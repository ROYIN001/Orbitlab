import { Color, WebGLRenderer, type WebGLRendererParameters } from 'three';
import { t } from '../i18n';

/** Context creation failed; other renderer/startup exceptions keep their own identity. */
export class WebGLContextError extends Error {
  constructor(cause: unknown, details: string[] = []) {
    const message = cause instanceof Error ? cause.message : String(cause);
    super([message, ...new Set(details)].join('\n'), { cause });
    this.name = 'WebGLContextError';
  }
}

/**
 * Nothing drawn now could be seen: the tab is hidden, or one of the app's modal
 * dialogs (src/ui/dialogs.ts `Modal`, class `dialog`: the profile chooser,
 * About, …) holds the page under its dark backdrop. The views skip their
 * drawing then, and only that: the flight and its recording go on. Not
 * `:modal`, which Chrome 94 (D-40) does not know; the loop inspector is a
 * non-modal `<dialog>` without the class, and the scene stays drawn beside it.
 */
export const unseen = (): boolean => document.hidden || !!document.querySelector('dialog.dialog[open]');

type RendererOptions = Omit<WebGLRendererParameters, 'canvas' | 'context' | 'powerPreference'> & {
  canvas: HTMLCanvasElement;
};

/**
 * Prefer the fast GPU, but let the browser choose when that request fails.
 * Retry inside context creation, before Three's diagnostic attribute-free
 * probe can create a context with different antialias/depth settings. Keep
 * Three in charge of renderer setup, including its opaque-canvas behavior.
 * The canvas override exists only during this synchronous constructor.
 */
export function createWebGLRenderer(options: RendererOptions): WebGLRenderer {
  const canvas = options.canvas;
  const original = canvas.getContext;
  const own = Object.getOwnPropertyDescriptor(canvas, 'getContext');
  const details: string[] = [];
  const onFailure = (event: Event): void => {
    const message = (event as WebGLContextEvent).statusMessage;
    if (message) details.push(message);
  };
  canvas.addEventListener('webglcontextcreationerror', onFailure);
  try {
    canvas.getContext = function (this: HTMLCanvasElement, kind: string, attrs?: unknown): RenderingContext | null {
      try {
        const context = original.call(this, kind, attrs);
        if (context || kind !== 'webgl2' || !attrs || typeof attrs !== 'object'
          || (attrs as WebGLContextAttributes).powerPreference !== 'high-performance') return context;
        return original.call(this, kind, { ...attrs, powerPreference: 'default' });
      } catch (error) {
        if (kind === 'webgl2') throw new WebGLContextError(error, details);
        throw error;
      }
    } as HTMLCanvasElement['getContext'];
    const renderer = new WebGLRenderer({ ...options, powerPreference: 'high-performance' });
    // FX-8: a lost context is accepted, so the browser may give it back; three
    // then rebuilds its state, all but the clear colour. The flight runs on
    // meanwhile, and a line says the view is restarting.
    const clear = new Color();
    let alpha = 1;
    canvas.addEventListener('webglcontextlost', (e) => {
      // a context the app gave back itself (`releaseWebGLRenderer`) is not to come back
      if (released.has(canvas)) return;
      e.preventDefault();
      renderer.getClearColor(clear);
      alpha = renderer.getClearAlpha();
      lostNote(canvas, true);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      renderer.setClearColor(clear, alpha);
      lostNote(canvas, false);
    });
    return renderer;
  } catch (error) {
    if (error instanceof Error && /^THREE\.WebGLRenderer: Error creating WebGL context(?: with your selected attributes)?\.$/.test(error.message)) {
      throw new WebGLContextError(error, details);
    }
    throw error;
  } finally {
    if (own) Object.defineProperty(canvas, 'getContext', own);
    else Reflect.deleteProperty(canvas, 'getContext');
    canvas.removeEventListener('webglcontextcreationerror', onFailure);
  }
}

/** Canvases whose renderer the app let go on purpose. */
const released = new WeakSet<HTMLCanvasElement>();

/**
 * AF-3 (M-PLATFORM-084): give a renderer's WebGL context back to the browser,
 * on purpose: its GPU objects are freed, the context is lost for good (not
 * accepted, so it is not restored) and no "view restarting" line is shown for
 * it. Textures the renderer shares with another view are not disposed here:
 * that is the caller's to decide.
 */
export function releaseWebGLRenderer(renderer: WebGLRenderer): void {
  const canvas = renderer.domElement;
  released.add(canvas);
  renderer.dispose();
  renderer.forceContextLoss();
  lostNote(canvas, false);
}

const lost = new Set<HTMLCanvasElement>();
let later: ReturnType<typeof setTimeout> | undefined;

/**
 * FX-8: the status line shown while any 3-D view has lost its context. It goes
 * in empty and is filled a moment later, so a screen reader announces it; a
 * context still lost after 20 s asks for a reload.
 */
function lostNote(canvas: HTMLCanvasElement, on: boolean): void {
  if (on) lost.add(canvas); else lost.delete(canvas);
  const old = document.getElementById('gl-lost');
  clearTimeout(later);
  if (!lost.size) { old?.remove(); return; }
  const note = old ?? document.body.appendChild(document.createElement('p'));
  note.id = 'gl-lost';
  note.className = 'pwa-toast gl-lost';
  // above the update toast, and never in the way of a press (no rule in style.css: its ceiling is full)
  note.setAttribute('style', 'margin:0;pointer-events:none;bottom:70px');
  note.setAttribute('role', 'status');
  const say = (key: string) => () => { note.textContent = t(key); };
  setTimeout(say('startup.glLost'));
  later = setTimeout(say('startup.closeTabs'), 20_000);
}
