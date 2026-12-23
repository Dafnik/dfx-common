import { Input, OPAClient, RequestOptions, ToInput } from '@open-policy-agent/opa';

export class MockOpaClient extends OPAClient {
  override evaluate<In extends Input | ToInput, Res>(path: string, input?: In, _opts?: RequestOptions<Res>): Promise<Res> {
    const token = typeof input === 'object' && input !== null && 'token' in input ? input['token'] : undefined;
    const allowed =
      (path === 'test/Organisationsverwaltung' && token === 'ADMIN') ||
      (path === 'test/Kundenverwaltung' && (token === 'ADMIN' || token === 'MODERATOR'));

    // The demo only evaluates boolean policies.
    return Promise.resolve(allowed as Res);
  }
}
