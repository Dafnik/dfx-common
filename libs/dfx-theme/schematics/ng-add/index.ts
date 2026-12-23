import { workspaces } from '@angular-devkit/core';
import { Rule, SchematicContext, SchematicsException, Tree } from '@angular-devkit/schematics';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';

type ProjectDefinition = workspaces.ProjectDefinition;
type WorkspaceDefinition = workspaces.WorkspaceDefinition;

interface NgAddOptions {
  project?: string;
  storage?: boolean;
  storageKey?: string;
  /** The current folder relative to the workspace root, set by the Angular CLI. `undefined` in the workspace root. */
  workingDirectory?: string;
}

const DEFAULT_STORAGE_KEY = 'theme';
const FLASH_PREVENTION_MARKER = 'dfx-theme Flash Prevention';
/** Matches the marker comment and the script after it. Captures the indentation, the opening tag and the content of the script. */
const FLASH_PREVENTION_SCRIPT = new RegExp(
  `([ \\t]*)<!--(?:(?!-->)[\\s\\S])*?${FLASH_PREVENTION_MARKER}(?:(?!-->)[\\s\\S])*-->\\s*(<script\\b(?:"[^"]*"|'[^']*'|[^>"'])*>)([\\s\\S]*?)</script>`,
  'i',
);
const DEFAULT_THEME_PLACEHOLDER = '__DFX_THEME_DEFAULT_THEME__';
const ENABLE_SYSTEM_PLACEHOLDER = '__DFX_THEME_ENABLE_SYSTEM__';
const USE_STORAGE_PLACEHOLDER = '__DFX_THEME_USE_STORAGE__';
const STORAGE_KEY_PLACEHOLDER = '__DFX_THEME_STORAGE_KEY__';

interface ThemeConfig {
  defaultTheme: string;
  enableSystem: boolean;
}

const DEFAULT_THEME_CONFIG: ThemeConfig = { defaultTheme: 'system', enableSystem: true };

interface ThemeProviderSetup {
  /** The values passed to `withThemeConfig()`, or `undefined` if they could not be determined. */
  config: ThemeConfig | undefined;
  /** Whether the provider uses storage, or `undefined` if it could not be determined. */
  useStorage: boolean | undefined;
  /** The storage key the provider uses, or `undefined` if it could not be determined. */
  storageKey: string | undefined;
}

/** The settings of the flash prevention script as JavaScript literals. */
interface FlashPreventionSettings {
  defaultTheme: string;
  enableSystem: string;
  useStorage: string;
  storageKey: string;
}

export function ngAdd(options: NgAddOptions = {}): Rule {
  return async (tree) => {
    const workspace = await readWorkspace(tree);
    const projectName = resolveProjectName(workspace, options.project, options.workingDirectory);
    const project = getProject(workspace, projectName);

    const storageRequested = options.storage === true || options.storageKey !== undefined;
    // An empty key enables storage with the default key
    const customStorageKey = options.storageKey || undefined;

    return (tree, context) => {
      const setup = setUpThemeProvider(tree, context, project, storageRequested, customStorageKey);
      setUpFlashPreventionScript(tree, context, project, setup);

      return tree;
    };
  };
}

function setUpThemeProvider(
  tree: Tree,
  context: SchematicContext,
  project: ProjectDefinition,
  storageRequested: boolean,
  customStorageKey: string | undefined,
): ThemeProviderSetup {
  const configPath = findApplicationConfigPath(tree, getMainFilePath(project));
  const source = tree.readText(configPath);
  const requestedStorageKey = customStorageKey ?? DEFAULT_STORAGE_KEY;
  const themeCall = findCall(source, 'provideTheme');

  if (!themeCall && hasFlashPreventionScript(tree, project)) {
    // The app is already set up, so the provider is most likely registered in another file
    context.logger.warn(
      `Could not find provideTheme() in "${configPath}", so no provider was added or changed. If it is not registered in another file, add it.`,
    );

    return { config: undefined, useStorage: undefined, storageKey: undefined };
  }

  if (!themeCall) {
    const storageFeature = storageRequested ? createStorageFeature(customStorageKey) : '';

    addNamedImports(tree, configPath, storageRequested ? ['provideTheme', 'withThemeStorage'] : ['provideTheme'], 'dfx-theme');
    addProviderToApplicationConfig(tree, configPath, `provideTheme(${storageFeature})`);

    return { config: DEFAULT_THEME_CONFIG, useStorage: storageRequested, storageKey: requestedStorageKey };
  }

  const configCall = findCall(themeCall.arguments, 'withThemeConfig');
  // Other arguments, like `...features` or `withMyFeature()`, can contain any setting and override the others
  const hasUnknownFeatures = !hasOnlyFeatureCalls(themeCall);
  const knownConfig = configCall ? readThemeConfig(configCall) : DEFAULT_THEME_CONFIG;
  const config = hasUnknownFeatures ? undefined : knownConfig;
  const storageCall = findCall(themeCall.arguments, 'withThemeStorage');

  if (storageCall) {
    const storageKey = hasUnknownFeatures ? undefined : readStorageKey(storageCall);

    if (customStorageKey && customStorageKey !== storageKey) {
      context.logger.warn(`Theme storage is already configured in "${configPath}". The storage key "${customStorageKey}" was not applied.`);
    }

    return { config, useStorage: true, storageKey };
  }

  if (hasUnknownFeatures) {
    if (storageRequested) {
      context.logger.warn(
        `Could not read all features passed to provideTheme() in "${configPath}", so withThemeStorage() was not added. If they do not contain it, add it.`,
      );
    }

    return { config, useStorage: undefined, storageKey: undefined };
  }

  if (storageRequested) {
    addThemeFeature(tree, configPath, themeCall, createStorageFeature(customStorageKey));
    addNamedImports(tree, configPath, ['withThemeStorage'], 'dfx-theme');
  }

  return { config, useStorage: storageRequested, storageKey: requestedStorageKey };
}

function hasFlashPreventionScript(tree: Tree, project: ProjectDefinition): boolean {
  const indexPath = getIndexHtmlPath(project);

  return tree.exists(indexPath) && tree.readText(indexPath).includes(FLASH_PREVENTION_MARKER);
}

function setUpFlashPreventionScript(tree: Tree, context: SchematicContext, project: ProjectDefinition, setup: ThemeProviderSetup): void {
  const indexPath = getIndexHtmlPath(project);

  if (!tree.exists(indexPath)) {
    throw new SchematicsException(`Could not find the application index.html file at "${indexPath}".`);
  }

  const indexHtml = tree.readText(indexPath);
  const existingScript = FLASH_PREVENTION_SCRIPT.exec(indexHtml);

  if (existingScript) {
    const [block, indentation, openingTag, script] = existingScript;
    const updatedBlock = createFlashPreventionScript(setup, readFlashPreventionSettings(script), indentation, openingTag);

    if (updatedBlock !== block) {
      tree.overwrite(
        indexPath,
        indexHtml.slice(0, existingScript.index) + updatedBlock + indexHtml.slice(existingScript.index + block.length),
      );
    }

    warnAboutUnreadableValues(context, indexPath, setup);
    return;
  }

  if (indexHtml.includes(FLASH_PREVENTION_MARKER)) {
    context.logger.warn(
      `Could not update the flash prevention script in "${indexPath}", because no script follows the "${FLASH_PREVENTION_MARKER}" comment. Remove the comment and the script and run ng add dfx-theme again.`,
    );
    return;
  }

  const headMatch = /<head(?:\s[^>]*)?>/i.exec(indexHtml);

  if (headMatch?.index === undefined) {
    throw new SchematicsException(`Could not find a <head> element in "${indexPath}".`);
  }

  const recorder = tree.beginUpdate(indexPath);
  recorder.insertRight(headMatch.index + headMatch[0].length, `\n${createFlashPreventionScript(setup)}`);
  tree.commitUpdate(recorder);

  warnAboutUnreadableValues(context, indexPath, setup);
}

function warnAboutUnreadableValues(context: SchematicContext, indexPath: string, setup: ThemeProviderSetup): void {
  if (setup.config === undefined) {
    context.logger.warn(
      `Could not read the values passed to withThemeConfig(). Set the same defaultTheme and enableSystem in the flash prevention script in "${indexPath}".`,
    );
  }

  if (setup.useStorage === undefined) {
    context.logger.warn(
      `Could not read whether provideTheme() uses withThemeStorage(). Set useStorage and the storage key in the flash prevention script in "${indexPath}" to match it.`,
    );
  } else if (setup.storageKey === undefined) {
    context.logger.warn(
      `Could not read the storage key passed to withThemeStorage(). Set the same storage key in the flash prevention script in "${indexPath}".`,
    );
  }
}

/** Reads the settings of an existing script. Settings that cannot be read are `undefined`. */
function readFlashPreventionSettings(script: string): Partial<FlashPreventionSettings> {
  const storageKey = /\blocalStorage\.getItem\(\s*((['"])(?:\\.|(?!\2)[^\\])*\2)/.exec(script)?.[1];

  return {
    defaultTheme: /\bconst defaultTheme = ((['"])(?:light|dark|system)\2)/.exec(script)?.[1],
    enableSystem: /\bconst enableSystem = (true|false)\b/.exec(script)?.[1],
    // Scripts of older versions have no `useStorage` and always read from storage
    useStorage: /\bconst useStorage = (true|false)\b/.exec(script)?.[1] ?? (storageKey && 'true'),
    storageKey,
  };
}

async function readWorkspace(tree: Tree): Promise<WorkspaceDefinition> {
  const host: workspaces.WorkspaceHost = {
    readFile: async (path) => tree.readText(path),
    writeFile: async (path, data) => {
      if (tree.exists(path)) {
        tree.overwrite(path, data);
      } else {
        tree.create(path, data);
      }
    },
    isDirectory: async (path) => !tree.exists(path) && tree.getDir(path).subfiles.length > 0,
    isFile: async (path) => tree.exists(path),
  };

  return (await workspaces.readWorkspace('/angular.json', host)).workspace;
}

function resolveProjectName(workspace: WorkspaceDefinition, requestedProject?: string, workingDirectory?: string): string {
  if (requestedProject) {
    const project = getProject(workspace, requestedProject);

    if (!isApplicationProject(project)) {
      throw new SchematicsException(`Project "${requestedProject}" is not an application project.`);
    }

    return requestedProject;
  }

  const currentProject = workingDirectory && findProjectByDirectory(workspace, workingDirectory);

  if (currentProject && isApplicationProject(getProject(workspace, currentProject))) {
    return currentProject;
  }

  const applicationProjectNames = [...workspace.projects]
    .filter(([, project]) => isApplicationProject(project))
    .map(([projectName]) => projectName);

  if (applicationProjectNames.length === 1) {
    return applicationProjectNames[0];
  }

  if (applicationProjectNames.length === 0) {
    throw new SchematicsException('No application project found. Run ng add dfx-theme --project <name>.');
  }

  throw new SchematicsException(
    `Multiple application projects found (${applicationProjectNames.join(', ')}). Run ng add dfx-theme --project <name>.`,
  );
}

/** Finds the innermost project that contains the directory. Ignores projects in the workspace root, because they contain every directory. */
function findProjectByDirectory(workspace: WorkspaceDefinition, directory: string): string | undefined {
  return [...workspace.projects]
    .map(([name, project]) => ({ name, root: joinTreePath(project.root).replace(/\/$/, '') }))
    .filter(({ root }) => root && `${directory}/`.startsWith(`${root}/`))
    .sort((a, b) => b.root.length - a.root.length)[0]?.name;
}

function getProject(workspace: WorkspaceDefinition, projectName: string): ProjectDefinition {
  const project = workspace.projects.get(projectName);

  if (!project) {
    throw new SchematicsException(`Project "${projectName}" could not be found.`);
  }

  return project;
}

function isApplicationProject(project: ProjectDefinition): boolean {
  return project.extensions['projectType'] === 'application';
}

function getMainFilePath(project: ProjectDefinition): string {
  const buildOptions = project.targets.get('build')?.options;
  const mainPath = buildOptions?.['browser'] ?? buildOptions?.['main'];

  if (typeof mainPath !== 'string') {
    throw new SchematicsException('Could not determine the application main file from the build target.');
  }

  return normalizeTreePath(mainPath);
}

function getIndexHtmlPath(project: ProjectDefinition): string {
  const indexOption = project.targets.get('build')?.options?.['index'];

  if (typeof indexOption === 'string') {
    return normalizeTreePath(indexOption);
  }

  if (isRecord(indexOption) && typeof indexOption['input'] === 'string') {
    return normalizeTreePath(indexOption['input']);
  }

  return joinTreePath(project.sourceRoot ?? joinTreePath(project.root, 'src'), 'index.html');
}

function findApplicationConfigPath(tree: Tree, mainPath: string): string {
  if (!tree.exists(mainPath)) {
    throw new SchematicsException(`Could not find the application main file at "${mainPath}".`);
  }

  const mainSource = tree.readText(mainPath);
  const configIdentifier = findBootstrapConfigIdentifier(mainSource, mainPath);
  const importPath = findRelativeImportPath(mainSource, configIdentifier, mainPath);

  const unresolvedPath = normalizeTreePath(posix.join(dirname(mainPath), importPath));
  const candidates = [unresolvedPath, `${unresolvedPath}.ts`, posix.join(unresolvedPath, 'index.ts')];

  const configPath = candidates.find((candidate) => tree.exists(candidate));

  if (!configPath) {
    throw new SchematicsException(`Could not find the application config imported by "${mainPath}".`);
  }

  return configPath;
}

function findBootstrapConfigIdentifier(source: string, mainPath: string): string {
  const match = /bootstrapApplication\s*\([^,]+,\s*([A-Za-z_$][\w$]*)/m.exec(source);

  if (!match) {
    throw new SchematicsException(`Could not find a configured bootstrapApplication call in "${mainPath}".`);
  }

  return match[1];
}

function findRelativeImportPath(source: string, identifier: string, mainPath: string): string {
  const importExpression = new RegExp(`import\\s*\\{[^}]*\\b${escapeRegExp(identifier)}\\b[^}]*\\}\\s*from\\s*['"]([^'"]+)['"]`);

  const match = importExpression.exec(source);
  const importPath = match?.[1];

  if (!importPath?.startsWith('.')) {
    throw new SchematicsException(`Could not resolve the application config imported by "${mainPath}".`);
  }

  return importPath;
}

interface CallExpression {
  /** The offset right after the opening parenthesis. */
  argumentsStart: number;
  arguments: string;
  /** The arguments without comments and string contents. */
  argumentsCode: string;
}

function findCall(source: string, functionName: string): CallExpression | undefined {
  const code = blankCommentsAndStrings(source);
  const callMatch = new RegExp(`\\b${functionName}\\s*\\(`).exec(code);

  if (!callMatch) {
    return undefined;
  }

  const argumentsStart = callMatch.index + callMatch[0].length;
  let argumentsEnd = argumentsStart;

  for (let depth = 1; argumentsEnd < code.length; argumentsEnd++) {
    if (code[argumentsEnd] === '(') {
      depth++;
    } else if (code[argumentsEnd] === ')' && --depth === 0) {
      break;
    }
  }

  return {
    argumentsStart,
    arguments: source.slice(argumentsStart, argumentsEnd),
    argumentsCode: code.slice(argumentsStart, argumentsEnd),
  };
}

const COMMENT_OR_STRING = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|(['"`])(?:\\[\s\S]|(?!\1)[^\\])*\1/g;

/** Replaces comments and string contents with spaces, so that all offsets stay the same. */
function blankCommentsAndStrings(source: string): string {
  return source.replace(COMMENT_OR_STRING, (match, quote: string | undefined) =>
    quote ? `${quote}${' '.repeat(match.length - 2)}${quote}` : ' '.repeat(match.length),
  );
}

function removeComments(source: string): string {
  return source.replace(COMMENT_OR_STRING, (match, quote: string | undefined) => (quote ? match : ''));
}

/** Whether all arguments of a `provideTheme()` call are calls of the built-in features. */
function hasOnlyFeatureCalls(themeCall: CallExpression): boolean {
  let code = themeCall.argumentsCode;
  let previousCode: string;

  do {
    previousCode = code;
    code = code.replace(/\([^()]*\)/g, '#');
  } while (code !== previousCode);

  return code.split(',').every((argument) => /^\s*(?:withTheme(?:Config|Storage|Strategies)\s*#\s*)?$/.test(argument));
}

/** Reads the values of a `withThemeConfig()` call. Returns `undefined` if they are not all plain literals. */
function readThemeConfig(configCall: CallExpression): ThemeConfig | undefined {
  const properties = /^\s*\{([^{}]*)\}\s*,?\s*$/.exec(removeComments(configCall.arguments))?.[1];

  if (properties === undefined) {
    return undefined;
  }

  const config = { ...DEFAULT_THEME_CONFIG };

  for (const property of properties.split(',').map((it) => it.trim())) {
    const defaultTheme = /^defaultTheme\s*:\s*(['"`])(light|dark|system)\1$/.exec(property)?.[2];
    const enableSystem = /^enableSystem\s*:\s*(true|false)$/.exec(property)?.[1];

    if (defaultTheme) {
      config.defaultTheme = defaultTheme;
    } else if (enableSystem) {
      config.enableSystem = enableSystem === 'true';
    } else if (property) {
      return undefined;
    }
  }

  return config;
}

/** Reads the key of a `withThemeStorage()` call. Returns `undefined` if it could be anything other than a plain string. */
function readStorageKey(storageCall: CallExpression): string | undefined {
  const options = removeComments(storageCall.arguments).trim().replace(/\s*,$/, '');

  if (!options) {
    return DEFAULT_STORAGE_KEY;
  }

  if (!options.startsWith('{') || !options.endsWith('}')) {
    return undefined;
  }

  let storageKey = DEFAULT_STORAGE_KEY;

  for (const property of splitAtTopLevelCommas(options.slice(1, -1)).map((it) => it.trim())) {
    const key = /^(?:key|'key'|"key")\s*:\s*(['"`])([^'"`\\$]*)\1$/.exec(property);

    if (key) {
      storageKey = key[2] || DEFAULT_STORAGE_KEY;
    } else if (property && !/^(?:manager\b|'manager'|"manager")/.test(property)) {
      return undefined;
    }
  }

  return storageKey;
}

/** Splits at commas that are not inside of brackets, strings or comments. */
function splitAtTopLevelCommas(source: string): string[] {
  const code = blankCommentsAndStrings(source);
  const parts: string[] = [];
  let depth = 0;
  let partStart = 0;

  for (let index = 0; index < code.length; index++) {
    if ('([{'.includes(code[index])) {
      depth++;
    } else if (')]}'.includes(code[index])) {
      depth--;
    } else if (code[index] === ',' && depth === 0) {
      parts.push(source.slice(partStart, index));
      partStart = index + 1;
    }
  }

  return [...parts, source.slice(partStart)];
}

function addThemeFeature(tree: Tree, path: string, themeCall: CallExpression, feature: string): void {
  let insertionOffset = themeCall.argumentsStart;
  let insertion = feature;

  if (themeCall.argumentsCode.trim()) {
    const whitespace = /^\s*/.exec(themeCall.arguments)?.[0] ?? '';
    insertionOffset += whitespace.length;
    insertion += `,${whitespace || ' '}`;
  }

  const recorder = tree.beginUpdate(path);
  recorder.insertLeft(insertionOffset, insertion);
  tree.commitUpdate(recorder);
}

function createStorageFeature(customStorageKey: string | undefined): string {
  return customStorageKey ? `withThemeStorage({ key: ${toJavascriptStringLiteral(customStorageKey)} })` : 'withThemeStorage()';
}

function addNamedImports(tree: Tree, path: string, symbols: string[], moduleName: string): void {
  const source = tree.readText(path);
  const existingImport = findNamedImport(source, moduleName);

  if (existingImport) {
    updateNamedImport(tree, path, existingImport, symbols, moduleName);
    return;
  }

  insertNamedImport(tree, path, source, symbols, moduleName);
}

function findNamedImport(source: string, moduleName: string): RegExpExecArray | null {
  const importExpression = new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"]${escapeRegExp(moduleName)}['"]\\s*;?`);

  return importExpression.exec(source);
}

function updateNamedImport(tree: Tree, path: string, importMatch: RegExpExecArray, symbols: string[], moduleName: string): void {
  const existingSymbols = importMatch[1]
    .split(',')
    .map((symbol) => symbol.trim())
    .filter(Boolean);

  const mergedSymbols = [...new Set([...existingSymbols, ...symbols])].sort();
  const replacement = `import { ${mergedSymbols.join(', ')} } from '${moduleName}';`;

  const recorder = tree.beginUpdate(path);
  recorder.remove(importMatch.index, importMatch[0].length);
  recorder.insertLeft(importMatch.index, replacement);
  tree.commitUpdate(recorder);
}

function insertNamedImport(tree: Tree, path: string, source: string, symbols: string[], moduleName: string): void {
  const importMatches = [...source.matchAll(/^import\b[^;]*;\s*$/gm)];
  const lastImport = importMatches.at(-1);

  const insertionOffset = lastImport?.index === undefined ? 0 : lastImport.index + lastImport[0].length;

  const prefix = insertionOffset === 0 ? '' : '\n';
  const importStatement = `${prefix}import { ${symbols.join(', ')} } from '${moduleName}';\n`;

  const recorder = tree.beginUpdate(path);
  recorder.insertLeft(insertionOffset, importStatement);
  tree.commitUpdate(recorder);
}

function addProviderToApplicationConfig(tree: Tree, path: string, provider: string): void {
  const source = tree.readText(path);

  const providersMatch = /\bproviders\s*:\s*\[/.exec(source);

  if (providersMatch?.index !== undefined) {
    insertIntoExistingProvidersArray(tree, path, source, providersMatch, provider);
    return;
  }

  insertProvidersProperty(tree, path, source, provider);
}

function insertIntoExistingProvidersArray(
  tree: Tree,
  path: string,
  source: string,
  providersMatch: RegExpExecArray,
  provider: string,
): void {
  const openingBracket = providersMatch.index + providersMatch[0].lastIndexOf('[');
  const hasExistingProviders = source.slice(openingBracket + 1).trimStart()[0] !== ']';

  const recorder = tree.beginUpdate(path);
  recorder.insertRight(openingBracket + 1, `${provider}${hasExistingProviders ? ', ' : ''}`);
  tree.commitUpdate(recorder);
}

function insertProvidersProperty(tree: Tree, path: string, source: string, provider: string): void {
  const configMatch = /(?:ApplicationConfig\s*=|satisfies\s+ApplicationConfig)\s*\{/.exec(source);

  if (configMatch?.index === undefined) {
    throw new SchematicsException(`Could not find an ApplicationConfig object in "${path}".`);
  }

  const openingBrace = configMatch.index + configMatch[0].lastIndexOf('{');

  const recorder = tree.beginUpdate(path);
  recorder.insertRight(openingBrace + 1, `\n  providers: [${provider}],`);
  tree.commitUpdate(recorder);
}

/** Creates the script from the provider. Values that could not be read from it are taken from the existing script. */
function createFlashPreventionScript(
  { config, useStorage, storageKey }: ThemeProviderSetup,
  existingSettings: Partial<FlashPreventionSettings> = {},
  indentation = '    ',
  openingTag = '<script>',
): string {
  const settings: FlashPreventionSettings = {
    defaultTheme: config ? `'${config.defaultTheme}'` : (existingSettings.defaultTheme ?? `'${DEFAULT_THEME_CONFIG.defaultTheme}'`),
    enableSystem: config ? String(config.enableSystem) : (existingSettings.enableSystem ?? String(DEFAULT_THEME_CONFIG.enableSystem)),
    useStorage: useStorage === undefined ? (existingSettings.useStorage ?? 'false') : String(useStorage),
    storageKey: storageKey === undefined ? (existingSettings.storageKey ?? `'${DEFAULT_STORAGE_KEY}'`) : toInlineScriptString(storageKey),
  };

  const script = readFlashPreventionAsset()
    .replace(DEFAULT_THEME_PLACEHOLDER, settings.defaultTheme)
    .replace(ENABLE_SYSTEM_PLACEHOLDER, settings.enableSystem)
    .replace(USE_STORAGE_PLACEHOLDER, settings.useStorage)
    .replace(STORAGE_KEY_PLACEHOLDER, () => settings.storageKey)
    .trim()
    .replace(/^(?=.)/gm, `${indentation}  `);

  return `${indentation}<!-- ${FLASH_PREVENTION_MARKER} - Prevents FOUC in all browsers -->
${indentation}${openingTag}
${script}
${indentation}</script>`;
}

function readFlashPreventionAsset(): string {
  const assetPaths = [
    join(import.meta.dirname, 'files', 'fouc-prevention.js'),
    join(process.cwd(), 'libs/dfx-theme/schematics/ng-add/files/fouc-prevention.js'),
  ];

  const assetPath = assetPaths.find((path) => existsSync(path));

  if (!assetPath) {
    throw new SchematicsException('Could not find the dfx-theme FOUC prevention script asset.');
  }

  return readFileSync(assetPath, 'utf8');
}

function normalizeTreePath(path: string): string {
  return path.replace(/^\/+/, '');
}

function joinTreePath(...paths: string[]): string {
  return normalizeTreePath(paths.filter(Boolean).join('/').replace(/\/+/g, '/'));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Escapes `<`, because `</script>` would end the inline script. */
function toInlineScriptString(value: string): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function toJavascriptStringLiteral(value: string): string {
  return `'${value
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')}'`;
}
