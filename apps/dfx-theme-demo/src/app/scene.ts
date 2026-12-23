import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * A cabin in the snow, by day or by night.
 * It only uses the CSS variables from `styles.css`, so it is correct before Angular has started.
 */
@Component({
  selector: 'app-scene',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg class="stars" width="100%" height="100%">
      @for (star of stars; track $index) {
        <circle [attr.cx]="star[0] + '%'" [attr.cy]="star[1] + '%'" [attr.r]="star[2]" />
      }
    </svg>

    <div class="wheel">
      <div class="sun"></div>
      <svg class="moon" viewBox="0 0 100 100"><path d="M62 6a45 45 0 1 0 32 62A37 37 0 0 1 62 6Z" /></svg>
    </div>

    <svg class="land" viewBox="0 0 1440 560">
      <defs>
        <g id="pine">
          <path d="M-5 0h10v-16h-10Z" fill="var(--cabin-shade)" />
          <path d="M0-112 22-72H12l20 32H18l22 30q-40 10-80 0l22-30h-14l20-32h-10Z" fill="var(--pine)" />
          <path d="M0-112 22-72q-11-7-19-2-8 5-14-1l-11 3Z" fill="var(--mountain-snow)" />
        </g>
      </defs>

      <path
        d="M-2000 560V380L-1700 290-1460 390-1180 250-960 380-700 310-520 400-180 290-40 380 130 262 250 340 330 300 520 420 640 350 760 400 930 236 1040 318 1110 272 1300 400 1480 290 1640 370 1900 280 2140 390 2420 260 2700 380 3000 290 3440 400V560Z"
        fill="var(--mountain)" />
      <path
        d="M130 262 55 314l34 2 28-14 22 20 26-12 85 30ZM930 236l-92 89 38-8 24 16 32-26 34 20 24-14 50 5ZM1110 272l-41 27 26-2 18 12 22-12 30 13ZM1480 290l-72 40 36 2 30-14 26 16 40-12Z"
        fill="var(--mountain-snow)" />

      <path
        d="M-2000 560V430Q-1300 380-700 430T160 428T640 440Q860 380 1080 424T1500 408Q2200 380 2700 430T3440 420V560Z"
        fill="var(--hill)" />
      @for (pine of farPines; track $index) {
        <use [attr.transform]="pine" href="#pine" />
      }

      <!-- Cabin -->
      <path d="M836 420v-46h18v60Z" fill="var(--cabin-shade)" />
      <path d="M833 368h24v9h-24Z" fill="var(--mountain-snow)" />
      <path d="M748 510v-66l38-46 38 46v66Z" fill="var(--cabin)" />
      <path d="M824 510v-66h58v66Z" fill="var(--cabin-shade)" />
      <path d="M786 392h72l34 52q-8 8-18 3t-20 2-30-3Z" fill="var(--mountain-snow)" />
      <path
        d="M746 446 786 397 826 446"
        fill="none"
        stroke="var(--mountain-snow)"
        stroke-width="10"
        stroke-linecap="round"
        stroke-linejoin="round" />
      <path d="M764 456h20v22h-20ZM840 460h26v20h-26Z" fill="var(--window)" />
      <path d="M774 456v22M764 467h20M853 460v20" stroke="var(--mountain-snow)" stroke-width="2.5" />
      <path d="M794 510v-42h18v42Z" fill="var(--mountain-snow)" />

      <path
        d="M-2000 562V490Q-1300 460-700 500T220 494T760 504Q960 512 1130 484T1500 486Q2100 460 2600 500T3440 490V562Z"
        fill="var(--background)" />
      @for (pine of nearPines; track $index) {
        <use [attr.transform]="pine" href="#pine" />
      }
    </svg>
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0 0 auto;
      z-index: -1;
      height: var(--scene-height);
      overflow: hidden;
      background: linear-gradient(var(--sky-top), var(--sky-bottom) 85%);
    }

    /* Keeps its size on every screen, wider screens see more of the land */
    .land {
      position: absolute;
      bottom: 0;
      left: 50%;
      width: auto;
      max-width: none;
      height: 100%;
      aspect-ratio: 1440 / 560;
      overflow: visible;
      translate: -50%;
    }

    .stars {
      position: absolute;
      inset: 0;
      fill: #fff;
      opacity: var(--night);
    }

    /* The sun is on one side of the wheel, the moon on the other. Its lower half is hidden by the land. */
    .wheel {
      position: absolute;
      top: var(--wheel-top);
      left: var(--wheel-left);
      height: 46rem;
      rotate: calc(var(--night) * 180deg);
    }

    .sun,
    .moon {
      position: absolute;
      left: -3rem;
      width: 6rem;
      height: 6rem;
    }

    .sun {
      top: 0;
      border-radius: 50%;
      background: #ffe27a;
      box-shadow: 0 0 0 1.25rem rgb(255 244 200 / 45%);
    }

    .moon {
      bottom: 0;
      rotate: 180deg;
      fill: #f6f0d8;
    }

    @media (prefers-reduced-motion: no-preference) {
      .stars {
        transition: opacity 0.7s ease;
      }

      .wheel {
        transition: rotate 0.9s cubic-bezier(0.4, 0, 0.2, 1);
      }
    }
  `,
})
export class Scene {
  // x and y in percent, radius in pixels
  protected readonly stars = [
    [4, 16, 1.5],
    [9, 41, 1],
    [14, 9, 1],
    [19, 55, 1.5],
    [27, 6, 1.5],
    [36, 13, 1],
    [44, 5, 1],
    [52, 20, 1.5],
    [58, 38, 1],
    [63, 11, 2],
    [68, 47, 1.5],
    [73, 25, 1],
    [81, 8, 1.5],
    [86, 34, 1],
    [90, 17, 2],
    [95, 44, 1.5],
    [97, 7, 1],
  ];

  protected readonly farPines = [
    'translate(-420 424) scale(.7)',
    'translate(-130 424) scale(.6)',
    'translate(60 432) scale(.5)',
    'translate(100 436) scale(.65)',
    'translate(400 446) scale(.55)',
    'translate(436 450) scale(.7)',
    'translate(590 446) scale(.55)',
    'translate(690 436) scale(.7)',
    'translate(940 422) scale(.6)',
    'translate(1010 430) scale(.8)',
    'translate(1240 432) scale(.55)',
    'translate(1390 428) scale(.7)',
    'translate(1680 414) scale(.6)',
    'translate(1900 412) scale(.75)',
  ];

  protected readonly nearPines = [
    'translate(-280 520) scale(1.2)',
    'translate(150 512) scale(1.1)',
    'translate(222 520) scale(.8)',
    'translate(612 520) scale(1)',
    'translate(932 524) scale(1.15)',
    'translate(1200 510) scale(1.35)',
    'translate(1276 516) scale(.95)',
    'translate(1780 508) scale(1.2)',
  ];
}
