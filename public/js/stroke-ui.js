window.StrokeUI = (() => {
  function charLoader(ch, onLoad, onError) {
    window.KanaData.loadStrokeBundle()
      .then((bundle) => {
        if (bundle && bundle[ch]) {
          onLoad(bundle[ch]);
        } else if (onError) {
          onError(new Error('Karakter tidak ditemukan: ' + ch));
        }
      })
      .catch((err) => {
        if (onError) onError(err);
      });
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function renderStrokeSteps(container, kanaStr) {
    const bundle = window.KanaData.getStrokeBundleSync();
    container.innerHTML = '';
    if (!bundle) {
      container.innerHTML = '<div class="text-sm text-base-content/60">Memuat urutan goresan...</div>';
      return 0;
    }

    const chars = [...kanaStr];
    let globalStep = 0;

    chars.forEach((ch, charIdx) => {
      const data = bundle[ch];
      if (!data) return;

      if (chars.length > 1) {
        const subHeader = document.createElement('div');
        subHeader.className = 'col-span-full flex items-center gap-2 text-xs font-semibold text-primary mt-2 first:mt-0';
        subHeader.textContent = `Bagian ${charIdx + 1}: ${ch} (${data.strokes.length} goresan)`;
        container.appendChild(subHeader);
      }

      data.strokes.forEach((_, stepIdx) => {
        globalStep += 1;
        const card = document.createElement('div');
        card.className = 'flex flex-col items-center p-2 rounded-lg bg-base-100 border border-base-300';

        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('viewBox', '0 0 1024 1024');
        svg.setAttribute('class', 'w-16 h-16 sm:w-20 sm:h-20');
        svg.setAttribute('aria-label', `Langkah ${globalStep} untuk ${ch}`);

        // Subtle quadrant guide lines
        const hLine = document.createElementNS(svgNS, 'line');
        hLine.setAttribute('x1', '0');
        hLine.setAttribute('y1', '512');
        hLine.setAttribute('x2', '1024');
        hLine.setAttribute('y2', '512');
        hLine.setAttribute('stroke', '#e6e1d6');
        hLine.setAttribute('stroke-width', '14');
        hLine.setAttribute('stroke-dasharray', '28 24');
        svg.appendChild(hLine);

        const vLine = document.createElementNS(svgNS, 'line');
        vLine.setAttribute('x1', '512');
        vLine.setAttribute('y1', '0');
        vLine.setAttribute('x2', '512');
        vLine.setAttribute('y2', '1024');
        vLine.setAttribute('stroke', '#e6e1d6');
        vLine.setAttribute('stroke-width', '14');
        vLine.setAttribute('stroke-dasharray', '28 24');
        svg.appendChild(vLine);

        const g = document.createElementNS(svgNS, 'g');
        g.setAttribute('transform', 'translate(0, 900) scale(1, -1)');

        // Ghost future strokes for spatial context
        for (let k = stepIdx + 1; k < data.strokes.length; k++) {
          const p = document.createElementNS(svgNS, 'path');
          p.setAttribute('d', data.strokes[k]);
          p.setAttribute('fill', '#ede9df');
          g.appendChild(p);
        }

        // Completed previous strokes
        for (let k = 0; k < stepIdx; k++) {
          const p = document.createElementNS(svgNS, 'path');
          p.setAttribute('d', data.strokes[k]);
          p.setAttribute('fill', 'rgba(11, 53, 89, 0.42)');
          g.appendChild(p);
        }

        // Active stroke highlighted in CSI Orange
        const activePath = document.createElementNS(svgNS, 'path');
        activePath.setAttribute('d', data.strokes[stepIdx]);
        activePath.setAttribute('fill', '#e36b13');
        g.appendChild(activePath);
        svg.appendChild(g);

        // Start point marker & direction line
        const median = data.medians[stepIdx];
        if (median && median.length > 0) {
          const startX = median[0][0];
          const startY = 900 - median[0][1];

          if (median.length > 1) {
            const nextX = median[1][0];
            const nextY = 900 - median[1][1];
            const dx = nextX - startX;
            const dy = nextY - startY;
            const len = Math.hypot(dx, dy) || 1;
            const arrowLen = Math.min(180, len);
            const ex = startX + (dx / len) * arrowLen;
            const ey = startY + (dy / len) * arrowLen;

            const dirLine = document.createElementNS(svgNS, 'line');
            dirLine.setAttribute('x1', String(startX));
            dirLine.setAttribute('y1', String(startY));
            dirLine.setAttribute('x2', String(ex));
            dirLine.setAttribute('y2', String(ey));
            dirLine.setAttribute('stroke', '#0b3559');
            dirLine.setAttribute('stroke-width', '26');
            dirLine.setAttribute('stroke-linecap', 'round');
            svg.appendChild(dirLine);
          }

          const bx = clamp(startX, 110, 914);
          const by = clamp(startY, 110, 914);

          const circle = document.createElementNS(svgNS, 'circle');
          circle.setAttribute('cx', String(bx));
          circle.setAttribute('cy', String(by));
          circle.setAttribute('r', '96');
          circle.setAttribute('fill', '#0b3559');
          circle.setAttribute('stroke', '#ffffff');
          circle.setAttribute('stroke-width', '20');
          svg.appendChild(circle);

          const num = document.createElementNS(svgNS, 'text');
          num.setAttribute('x', String(bx));
          num.setAttribute('y', String(by + 38));
          num.setAttribute('text-anchor', 'middle');
          num.setAttribute('fill', '#ffffff');
          num.setAttribute('font-size', '118');
          num.setAttribute('font-weight', '700');
          num.setAttribute('font-family', 'JetBrains Mono, monospace');
          num.textContent = String(stepIdx + 1);
          svg.appendChild(num);
        }

        const label = document.createElement('div');
        label.className = 'mt-1 text-[11px] font-mono-num text-base-content/70';
        label.textContent = `Goresan ${stepIdx + 1}`;

        card.appendChild(svg);
        card.appendChild(label);
        container.appendChild(card);
      });
    });

    return globalStep;
  }

  function createAnimator(container, kanaStr, opts = {}) {
    container.innerHTML = '';
    const chars = [...kanaStr];
    const size = opts.size || (chars.length > 1 ? 148 : 220);
    let speed = opts.speed || 1;
    let isPaused = false;
    let isPlaying = false;
    let cancelled = false;

    const wrap = document.createElement('div');
    wrap.className = 'flex items-center justify-center gap-3 flex-wrap';
    container.appendChild(wrap);

    const writers = chars.map((ch) => {
      const box = document.createElement('div');
      box.className = 'kana-grid-bg border border-base-300 rounded-lg overflow-hidden';
      box.style.width = `${size}px`;
      box.style.height = `${size}px`;
      wrap.appendChild(box);

      return window.HanziWriter.create(box, ch, {
        charDataLoader: charLoader,
        width: size,
        height: size,
        padding: 14,
        showOutline: true,
        showCharacter: false,
        strokeColor: '#0b3559',
        outlineColor: '#ddd6c7',
        highlightColor: '#e36b13',
        strokeAnimationSpeed: speed,
        delayBetweenStrokes: 260
      });
    });

    async function play() {
      cancelled = false;
      isPaused = false;
      isPlaying = true;
      writers.forEach((w) => {
        w.hideCharacter();
      });

      for (let i = 0; i < writers.length; i++) {
        if (cancelled) break;
        await new Promise((resolve) => {
          writers[i].animateCharacter({
            onComplete: () => resolve()
          });
        });
      }
      isPlaying = false;
      if (opts.onDone) opts.onDone();
    }

    function pauseResume() {
      if (!isPlaying) return false;
      if (isPaused) {
        writers.forEach((w) => w.resumeAnimation());
        isPaused = false;
      } else {
        writers.forEach((w) => w.pauseAnimation());
        isPaused = true;
      }
      return isPaused;
    }

    function showAll() {
      cancelled = true;
      isPlaying = false;
      writers.forEach((w) => w.showCharacter());
    }

    function reset() {
      cancelled = true;
      isPlaying = false;
      isPaused = false;
      writers.forEach((w) => w.hideCharacter());
    }

    function setSpeed(nextSpeed) {
      speed = nextSpeed;
      // HanziWriter picks up speed on new instances; recreate cleanly if changed
      return createAnimator(container, kanaStr, { ...opts, speed: nextSpeed });
    }

    // Auto-play on creation unless disabled
    if (opts.autoPlay !== false) {
      setTimeout(() => {
        if (!cancelled) play();
      }, 120);
    }

    return {
      play,
      pauseResume,
      showAll,
      reset,
      setSpeed,
      destroy: () => {
        cancelled = true;
        container.innerHTML = '';
      }
    };
  }

  function createWritingQuiz(container, kanaStr, callbacks = {}) {
    container.innerHTML = '';
    const chars = [...kanaStr];
    const size = chars.length > 1 ? 210 : 280;
    const bundle = window.KanaData.getStrokeBundleSync();

    let showOutline = callbacks.showOutline !== false;
    let activeIdx = 0;
    let totalMistakes = 0;
    let totalStrokes = 0;
    let completedStrokesBefore = 0;

    chars.forEach((ch) => {
      if (bundle && bundle[ch]) {
        totalStrokes += bundle[ch].strokes.length;
      }
    });

    const wrap = document.createElement('div');
    wrap.className = 'flex items-center justify-center gap-4 flex-wrap';
    container.appendChild(wrap);

    const writers = chars.map((ch, idx) => {
      const card = document.createElement('div');
      card.className = 'flex flex-col items-center gap-2';

      const box = document.createElement('div');
      box.className = 'kana-grid-bg border-2 rounded-xl overflow-hidden transition-colors ' +
        (idx === 0 ? 'border-primary' : 'border-base-300 opacity-60');
      box.style.width = `${size}px`;
      box.style.height = `${size}px`;
      box.style.touchAction = 'none';
      card.appendChild(box);

      if (chars.length > 1) {
        const cap = document.createElement('div');
        cap.className = 'text-xs font-mono-num text-base-content/70';
        cap.textContent = `Karakter ${idx + 1}: ${ch}`;
        card.appendChild(cap);
      }

      wrap.appendChild(card);

      const writer = window.HanziWriter.create(box, ch, {
        charDataLoader: charLoader,
        width: size,
        height: size,
        padding: 18,
        showOutline,
        showCharacter: false,
        strokeColor: '#0b3559',
        outlineColor: '#dfd9cc',
        highlightColor: '#e36b13',
        drawingColor: '#0b3559',
        drawingWidth: 20,
        showHintAfterMisses: 2,
        leniency: 1.3
      });

      return { writer, box, ch, strokeCount: bundle && bundle[ch] ? bundle[ch].strokes.length : 1, currentStrokeIdx: 0 };
    });

    function runQuizAt(idx) {
      if (idx >= writers.length) {
        const accuracy = totalStrokes > 0
          ? Math.max(0, Math.round(((totalStrokes - Math.min(totalMistakes, totalStrokes)) / totalStrokes) * 100))
          : 100;
        if (callbacks.onFinish) {
          callbacks.onFinish({
            totalStrokes,
            mistakes: totalMistakes,
            accuracy
          });
        }
        return;
      }

      activeIdx = idx;
      writers.forEach((item, i) => {
        if (i === idx) {
          item.box.classList.remove('border-base-300', 'opacity-60');
          item.box.classList.add('border-primary');
        } else if (i < idx) {
          item.box.classList.remove('border-primary', 'opacity-60');
          item.box.classList.add('border-success');
        } else {
          item.box.classList.remove('border-primary');
          item.box.classList.add('border-base-300', 'opacity-60');
        }
      });

      const current = writers[idx];
      current.currentStrokeIdx = 0;
      let localStrokeNum = 0;

      if (callbacks.onProgress) {
        callbacks.onProgress({
          completedStrokes: completedStrokesBefore,
          totalStrokes,
          mistakes: totalMistakes,
          activeChar: current.ch,
          status: 'ready'
        });
      }

      current.writer.quiz({
        onMistake: (strokeData) => {
          totalMistakes += 1;
          if (callbacks.onMistake) {
            callbacks.onMistake({
              strokeNum: completedStrokesBefore + strokeData.strokeNum + 1,
              totalStrokes,
              mistakes: totalMistakes
            });
          }
        },
        onCorrectStroke: (strokeData) => {
          localStrokeNum = strokeData.strokeNum + 1;
          current.currentStrokeIdx = localStrokeNum;
          if (callbacks.onProgress) {
            callbacks.onProgress({
              completedStrokes: completedStrokesBefore + localStrokeNum,
              totalStrokes,
              mistakes: totalMistakes,
              activeChar: current.ch,
              status: 'correct'
            });
          }
        },
        onComplete: () => {
          completedStrokesBefore += current.strokeCount;
          runQuizAt(idx + 1);
        }
      });
    }

    runQuizAt(0);

    return {
      setOutline(visible) {
        showOutline = visible;
        writers.forEach((item) => {
          if (visible) item.writer.showOutline();
          else item.writer.hideOutline();
        });
      },
      hint() {
        const cur = writers[activeIdx];
        if (!cur) return;
        const idx = Math.min(cur.currentStrokeIdx || 0, Math.max(0, cur.strokeCount - 1));
        cur.writer.highlightStroke(idx);
      },
      reset() {
        totalMistakes = 0;
        completedStrokesBefore = 0;
        writers.forEach((item) => {
          item.writer.cancelQuiz();
          item.writer.hideCharacter();
          item.box.classList.remove('border-success');
        });
        runQuizAt(0);
      },
      destroy() {
        writers.forEach((item) => item.writer.cancelQuiz());
        container.innerHTML = '';
      }
    };
  }

  function createFreeCanvas(canvasEl, options = {}) {
    const ctx = canvasEl.getContext('2d');
    let brushSize = options.brushSize || 10;
    let strokeHistory = [];
    let currentPath = null;
    let isDrawing = false;

    function resize() {
      const rect = canvasEl.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const size = Math.max(240, Math.round(rect.width || 280));
      canvasEl.width = size * dpr;
      canvasEl.height = size * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      redraw();
    }

    function drawStroke(path) {
      if (path.points.length === 0) return;
      ctx.save();
      ctx.strokeStyle = '#0b3559';
      ctx.fillStyle = '#0b3559';
      ctx.lineWidth = path.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (path.points.length === 1) {
        ctx.beginPath();
        ctx.arc(path.points[0].x, path.points[0].y, path.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(path.points[0].x, path.points[0].y);
        for (let i = 1; i < path.points.length - 1; i++) {
          const midX = (path.points[i].x + path.points[i + 1].x) / 2;
          const midY = (path.points[i].y + path.points[i + 1].y) / 2;
          ctx.quadraticCurveTo(path.points[i].x, path.points[i].y, midX, midY);
        }
        const last = path.points[path.points.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    function redraw() {
      const rect = canvasEl.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width || canvasEl.width, rect.height || canvasEl.height);
      strokeHistory.forEach(drawStroke);
      if (currentPath) drawStroke(currentPath);
    }

    function getPos(e) {
      const rect = canvasEl.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }

    function onPointerDown(e) {
      e.preventDefault();
      canvasEl.setPointerCapture(e.pointerId);
      isDrawing = true;
      currentPath = { size: brushSize, points: [getPos(e)] };
      redraw();
    }

    function onPointerMove(e) {
      if (!isDrawing || !currentPath) return;
      e.preventDefault();
      currentPath.points.push(getPos(e));
      redraw();
    }

    function onPointerUp(e) {
      if (!isDrawing) return;
      e.preventDefault();
      isDrawing = false;
      if (currentPath) {
        strokeHistory.push(currentPath);
        currentPath = null;
        redraw();
      }
    }

    canvasEl.addEventListener('pointerdown', onPointerDown);
    canvasEl.addEventListener('pointermove', onPointerMove);
    canvasEl.addEventListener('pointerup', onPointerUp);
    canvasEl.addEventListener('pointercancel', onPointerUp);

    resize();

    return {
      setBrushSize(nextSize) {
        brushSize = nextSize;
      },
      undo() {
        strokeHistory.pop();
        redraw();
      },
      clear() {
        strokeHistory = [];
        currentPath = null;
        redraw();
      },
      resize
    };
  }

  return {
    renderStrokeSteps,
    createAnimator,
    createWritingQuiz,
    createFreeCanvas
  };
})();
