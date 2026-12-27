// The iPhone bundle and the preview mount the same local player.
const guideStyle = new URL('guide.css',document.currentScript.src);
customElements.define('form-guide', class extends HTMLElement {
  connectedCallback() {
    const root = this.shadowRoot ?? this.attachShadow({mode:'open'});
    root.innerHTML = `<link rel="stylesheet" href="${guideStyle}">
  <section id="library" hidden>
    <h1>Choose a movement</h1>
    <p id="custom"></p>
    <input type="search" aria-label="Find a form guide" placeholder="Find a form guide">
    <div id="results"></div>
  </section>
  <main hidden>
    <button id="change" hidden>‹ Choose another movement</button>
    <h1 id="name"></h1>
    <div class="stage">
      <div class="view"><span id="focus"></span><span id="overhead" hidden>Overhead view</span></div>
      <canvas aria-hidden="true"></canvas>
      <div class="controls">
        <button id="play" aria-label="Pause animation">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="currentColor">
            <path id="symbol" d="M3 2h4v14H3zM11 2h4v14h-4z"/>
          </svg>
        </button>
        <input type="range" min="0" max="1000" value="0" aria-label="Animation position">
      </div>
    </div>
    <div id="steps" role="group" aria-label="Jump to a step"></div>
    <div aria-live="polite" aria-atomic="true">
      <div id="count"></div>
      <h2></h2>
      <p id="cue"></p>
    </div>
    <div class="buttons">
      <button id="previous">Back</button>
      <button id="next">Next step</button>
    </div>
    <p class="note">Use a comfortable range of motion. Stop if you feel pain.</p>
  </main>`;
    this.stop = mountPlayer(this,root);
  }

  disconnectedCallback() { this.stop(); }
});

function mountPlayer(host,root) {
  const $ = selector => root.querySelector(selector);
  const canvas = $('canvas'), ctx = canvas.getContext('2d');
  const slider = $('input[type=range]');
  const requested = host.getAttribute('exercise') ?? decodeURIComponent(location.hash.slice(1));
  const match = guides.get(keyFor(requested));
  let item, scene, step, phase, lastTime, frame;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;

  function draw() {
    drawFigure(ctx, scene, phase, item.steps[step][0]);
    slider.value = Math.round(phase*1000);
  }

  function tick(now) {
    if (lastTime) phase = (phase + Math.min(now-lastTime,100)/(1000*(scene.seconds||4))) % 1;
    lastTime = now;
    draw();
    frame = requestAnimationFrame(tick);
  }

  function playback(run) {
    cancelAnimationFrame(frame);
    playing = run;
    lastTime = null;
    if (run) frame = requestAnimationFrame(tick);
    $('#play').setAttribute('aria-label', run ? 'Pause animation' : 'Play animation');
    $('#symbol').setAttribute('d',run ? 'M3 2h4v14H3zM11 2h4v14h-4z' : 'M3 1l13 8-13 8Z');
  }

  function selectStep(index) {
    step = index;
    scene = sceneFor(item,step);
    phase = playing ? 0 : .5;
    const [focus,title,cue] = item.steps[index];
    $('#focus').textContent = focus;
    $('#overhead').hidden = !scene.overhead;
    $('h2').textContent = title;
    $('#cue').textContent = cue;
    $('#count').textContent = 'Step '+(step+1)+' of '+item.steps.length;
    $('#previous').disabled = step===0;
    $('#next').textContent = step===item.steps.length-1 ? 'Start over' : 'Next step';
    for (const [i,button] of [...$('#steps').children].entries()) {
      button.classList.toggle('done',i<step);
      if (i===step) button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    }
    draw();
  }

  function showGuide(guide) {
    item = guide;
    $('#library').hidden = true;
    $('main').hidden = false;
    $('#change').hidden = !!match;
    $('#name').textContent = item.name;
    $('#steps').replaceChildren(...item.steps.map(([,title],i) => {
      const button = document.createElement('button');
      button.setAttribute('aria-label','Step '+(i+1)+', '+title);
      button.onclick = () => selectStep(i);
      return button;
    }));
    selectStep(0);
    playback(playing);
    host.scrollTop = 0;
  }

  function chooseGuide() {
    cancelAnimationFrame(frame);
    $('main').hidden = true;
    $('#library').hidden = false;
    if (requested) $('#custom').textContent = 'No exact guide for “'+requested+'”. Choose the same movement to see its form. Your log will keep its original name.';
    const search = $('input[type=search]');
    const options = [...guides.values()].sort((a,b)=>a.name.localeCompare(b.name));
    search.oninput = () => {
      const matches = options.filter(g=>keyFor(g.name).includes(keyFor(search.value)));
      $('#results').replaceChildren(...matches.map(g => {
        const button = document.createElement('button');
        button.textContent = g.name;
        button.onclick = () => showGuide(g);
        return button;
      }));
      if (!matches.length) $('#results').textContent = 'No matching guide. Try a shorter name.';
    };
    search.oninput();
    host.scrollTop = 0;
  }

  $('#change').onclick = chooseGuide;
  $('#play').onclick = () => playback(!playing);
  slider.oninput = () => {
    playback(false);
    phase = slider.valueAsNumber/1000;
    draw();
  };
  $('#previous').onclick = () => selectStep(step-1);
  $('#next').onclick = () => selectStep((step+1)%item.steps.length);
  const observer = new ResizeObserver(() => {
    if (!item || !canvas.clientWidth) return;
    const ratio = Math.min(devicePixelRatio,2);
    canvas.width = canvas.clientWidth*ratio;
    canvas.height = canvas.clientHeight*ratio;
    draw();
  });
  observer.observe(canvas);

  if (match) showGuide(match);
  else chooseGuide();
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}
