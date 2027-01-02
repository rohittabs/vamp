// The markup of the two minute tour and of the page about everything. Both have the same one, so it is here and not in their HTML files.
// view.js explains the words in {{ }}, and what each, if, ref and @click mean.

export const MARKUP = `
<main class="tour" ref="root">
  <header class="top" ref="top">
    <a class="open" href="./"><svg viewBox="-72 -72 144 144" aria-hidden="true"><rect x="-72" y="-72" width="144" height="144" rx="36"/><use href="#mark" transform="translate(0 3) scale(1.04)"/></svg>Open Vamp</a>
    <button class="round" data-on="{{ sound.on }}" aria-label="{{ sound.label }}" title="{{ sound.label }}" @click="sound.press">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M4 9.5v5h3.6L12.5 19V5L7.6 9.5z" fill="currentColor"/>
        <path if="sound.on" d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.4a8 8 0 0 1 0 11.2"/>
        <path if="sound.off" d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>
      </svg>
    </button>
    <button class="round" aria-label="{{ lights.label }}" title="{{ lights.label }}" @click="lights.press">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path if="lights.on" d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>
        <g if="lights.off"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></g>
      </svg>
    </button>
  </header>

  <div class="pages" ref="pages" tabindex="0" role="region" aria-label="{{ title }}" @scroll="scrolled">
    <section each="g in pages" class="page {{ g.look }}" aria-label="{{ g.name }}" data-here="{{ g.here }}">
      <div class="first"><div class="words">
        <div class="say">
          <svg if="g.logo" class="logo" viewBox="-9 -768 2814 964" role="img" aria-label="Vamp"><use href="#logo"/></svg>
          <p if="g.cap" class="cap">{{ g.cap }}</p>
          <h1 if="g.title">{{ g.title }}</h1>
          <h2 if="g.head">{{ g.head }}</h2>
          <p if="g.text" class="text">{{ g.text }}</p>
          <dl if="g.side" class="rows"><template each="row in g.side"><dt>{{ row.big }}</dt><dd>{{ row.small }}</dd></template></dl>
        </div>
        <div if="g.more" class="more">
          <div if="g.more.chips" class="pills chips">
            <button each="chip in g.more.chips" class="pill" @click="chip.press">{{ chip.word }}</button>
          </div>
          <dl if="g.more.facts" class="facts"><div each="fact in g.more.facts"><dt>{{ fact.big }}</dt><dd>{{ fact.small }}</dd></div></dl>
          <ol if="g.more.steps" class="steps {{ g.more.steps.look }}">
            <li each="step in g.more.steps.list">
              <svg viewBox="-46 -62 92 124" aria-hidden="true"><use href="#pick"/><text x="0" y="6" text-anchor="middle">{{ step.n }}</text></svg>
              <span>{{ step.text }}</span>
            </li>
          </ol>
          <dl if="g.more.rows" class="rows"><template each="row in g.more.rows"><dt>{{ row.big }}</dt><dd>{{ row.small }}</dd></template></dl>
          <dl if="g.more.keys" class="keys">
            <div each="line in g.more.keys"><dt><kbd each="key in line.keys" class="{{ key.look }}">{{ key.word }}</kbd></dt><dd>{{ line.what }}</dd></div>
          </dl>
          <div if="g.more.song" class="song">
            <div each="chord in g.more.song" class="chord">{{ chord.name }}<i style="background-image: {{ chord.art }}"></i><i style="background-image: {{ chord.lit }}"></i></div>
          </div>
          <template if="g.more.tin">
            <div class="tin" role="group" aria-label="The patterns">
              <button each="pick in g.more.tin.picks" aria-label="{{ pick.word }}" title="{{ pick.word }}" aria-pressed="{{ pick.on }}" style="background-image: {{ pick.art }}" @click="pick.press"></button>
            </div>
            <p class="named" aria-live="polite"><b>{{ g.more.tin.name }}</b>{{ g.more.tin.hint }}</p>
          </template>
          <div if="g.more.strip" class="strip {{ g.more.strip.look }}" role="{{ g.more.strip.role }}" aria-label="{{ g.more.strip.label }}" style="--row: {{ g.more.strip.row }}; --all: {{ g.more.strip.all }}">
            <button each="stroke in g.more.strip.strokes" class="stroke {{ stroke.look }}" aria-label="{{ stroke.label }}" disabled="{{ stroke.still }}" @click="stroke.tap">
              <span if="stroke.over"><svg if="stroke.over.accent" viewBox="-8 -6 16 12" aria-hidden="true"><path d="M-6-4.2L6 0-6 4.2"/></svg>{{ stroke.over.words }}<svg if="stroke.over.dot" class="dot" viewBox="-8 -4 16 8" aria-hidden="true"><path d="M0 0v.01" stroke-width="6.6"/></svg></span>
              <svg class="pick" viewBox="-44 -62 88 124" aria-hidden="true" style="--loud: {{ stroke.loud }}; --brush: 8">
                <g class="turn">
                  <use class="body" href="#pick"/>
                  <path if="stroke.wave" class="wave" d="M0-40c12 5 12 10 0 15s-12 10 0 15 12 10 0 15-8 9 0 13 4 5 0 9"/>
                </g>
                <use if="stroke.rest" class="sign" href="#{{ stroke.rest }}"/>
                <g class="mark">
                  <path if="stroke.chuck" class="cross" d="M-15-15L15 15M15-15L-15 15"/>
                  <use if="stroke.clef" href="#{{ stroke.clef }}"/>
                  <g if="stroke.ghost"><ellipse cx="-11.5" cy="-5" rx="5" ry="7.8"/><ellipse cx="11.5" cy="-5" rx="5" ry="7.8"/><ellipse cx="0" cy="11" rx="3.6" ry="4.4"/></g>
                </g>
              </svg>
              <b>{{ stroke.count }}</b>
            </button>
          </div>
          <div if="g.more.tries" class="pills {{ g.more.tries.look }}" role="group" aria-label="{{ g.cap }}">
            <button each="one in g.more.tries.list" class="pill" aria-pressed="{{ one.on }}" @click="one.press">{{ one.word }}</button>
          </div>
          <p if="g.more.foot" class="foot">{{ g.more.foot }}</p>
          <div if="g.more.end" class="end">
            <a class="big" href="./">Open Vamp</a>
            <button class="pill" @click="copy">Copy link</button>
            <a class="pill" href="{{ g.more.end.to }}">{{ g.more.end.word }}</a>
          </div>
        </div>
      </div></div>
      <div if="g.learn" class="learn">
        <div class="roof"></div>
        <p class="cap">In plain words</p>
        <div class="lessons">
          <div each="lesson in g.learn.lessons" class="lesson">
            <h3>{{ lesson.head }}</h3>
            <template each="part in lesson.parts">
              <p if="part.text">{{ part.text }}</p>
              <ul if="part.list"><li each="line in part.list">{{ line }}</li></ul>
            </template>
          </div>
        </div>
        <div class="pills on">
          <button class="pill" @click="g.learn.next">Next: {{ g.learn.name }}</button>
          <button class="pill" @click="g.learn.all">All parts</button>
        </div>
      </div>
    </section>
  </div>

  <div class="way" aria-hidden="true" style="transform: {{ way }}"></div>
  <button if="next" class="next" @click="next">
    <span class="touch">Swipe up</span><span class="mouse">Scroll or press &darr;</span>
    <svg class="touch" viewBox="0 0 16 10" width="14" height="9" aria-hidden="true"><path d="M2 2l6 6 6-6"/></svg>
  </button>
  <p class="note" role="status">{{ note }}</p>
</main>
`;
