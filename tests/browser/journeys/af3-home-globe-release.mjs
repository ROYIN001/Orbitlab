/**
 * AF-3 (M-PLATFORM-084): leaving Home gives the globe's WebGL context back.
 * Home, scrolled to the globe at the page's end; then Explore: the globe's
 * canvas is gone, its context is lost on purpose, no "view restarting" line
 * shows, and the launch scene, whose Earth maps the globe shared, still draws
 * a textured Earth. Back to Home, the globe is built and draws again. Each
 * view's `renderer.info.memory` is logged, the measurement the plan asks for.
 */
export const smoke = false;
export const timeoutMs = 300_000;

export default async function homeGlobeRelease(t) {
  const app = await t.open({ hash: '#/home', contextOptions: { reducedMotion: 'reduce' } });
  const { page } = app;
  await page.evaluate(() => {
    window.__af3 = {
      /** after two frames: the canvas at 24 × 16, its mean and spread of luminance */
      async look(canvas) {
        for (let i = 0; i < 2; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
        const c = document.createElement('canvas');
        c.width = 24; c.height = 16;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(canvas, 0, 0, c.width, c.height);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        const lum = [];
        for (let k = 0; k < d.length; k += 4) lum.push(0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]);
        const mean = lum.reduce((a, b) => a + b, 0) / lum.length;
        return { mean, spread: Math.sqrt(lum.reduce((a, b) => a + (b - mean) ** 2, 0) / lum.length) };
      },
      views() {
        const r = (x) => x && { lost: x.getContext().isContextLost(), memory: { ...x.info.memory }, frame: x.info.render.frame };
        return {
          launch: r(window.orbitlab.scene?.renderer),
          globe: r(window.orbitlab.homeStage.globe?.view.renderer),
          kept: r(window.__af3.globe),
          globeCanvases: document.querySelectorAll('canvas.home-globe').length,
          canvases: document.querySelectorAll('canvas').length,
        };
      },
      status() {
        const el = document.querySelector('[role="status"].gl-lost');
        return el && !el.hidden && el.getClientRects().length > 0 ? el.textContent : null;
      },
    };
  });
  const views = () => page.evaluate(() => window.__af3.views());
  const toGlobe = () => page.evaluate(() => { const s = document.querySelector('.home-scroll'); s.scrollTop = s.scrollHeight; });
  const globeDraws = () => t.until(() => page.evaluate(() => (window.orbitlab.homeStage.globe?.view.renderer.info.render.frame ?? 0) > 3), { timeoutMs: 60_000 });

  await toGlobe();
  if (!t.check(await globeDraws(), 'home: the globe does not draw')) return;
  // the textures in: the Earth's maps reach the globe's context
  await page.waitForTimeout(3000);
  const onHome = await views();
  t.log('on Home, at the globe', JSON.stringify(onHome));
  await page.evaluate(() => { window.__af3.globe = window.orbitlab.homeStage.globe.view.renderer; });

  await page.evaluate(() => { location.hash = '#/launch/explore'; });
  await t.until(() => page.evaluate(() => document.querySelector('.home-scroll')?.getClientRects().length === 0 || location.hash === '#/launch/explore'), { timeoutMs: 10_000 });
  await page.waitForTimeout(2000);
  const inExplore = await views();
  t.log('in Explore', JSON.stringify(inExplore));
  t.check(inExplore.globeCanvases === 0, `explore: the globe's canvas is still in the page (${inExplore.globeCanvases})`);
  t.check(!inExplore.globe, 'explore: the Home stage still holds its globe');
  t.check(inExplore.kept?.lost === true, 'explore: the globe\'s WebGL context was not given back');
  t.check(!(await page.evaluate(() => window.__af3.status())), 'explore: a "view restarting" line shows for a context the app gave back itself');
  t.check(inExplore.launch && !inExplore.launch.lost, 'explore: the launch scene has no context');
  t.check((inExplore.launch?.memory.textures ?? 0) >= (onHome.launch?.memory.textures ?? 0), `explore: the launch scene lost textures (${onHome.launch?.memory.textures} → ${inExplore.launch?.memory.textures})`);
  const launchLook = await page.evaluate(() => window.__af3.look(window.orbitlab.scene.renderer.domElement));
  t.log('explore: launch scene luminance', launchLook.mean.toFixed(1), '±', launchLook.spread.toFixed(1));
  t.check(launchLook.spread > 2, `explore: the launch scene is blank (mean ${launchLook.mean.toFixed(1)}, spread ${launchLook.spread.toFixed(1)})`);

  await page.evaluate(() => { location.hash = '#/home'; });
  await page.waitForTimeout(1500);
  await toGlobe();
  t.check(await globeDraws(), 'home again: the globe does not draw');
  await page.waitForTimeout(1500);
  const back = await views();
  t.log('back on Home', JSON.stringify(back));
  t.check(back.globeCanvases === 1, `home again: ${back.globeCanvases} globe canvases`);
  const globeLook = await page.evaluate(() => window.__af3.look(window.orbitlab.homeStage.globe.canvas));
  t.check(globeLook.spread > 2, `home again: the globe is blank (mean ${globeLook.mean.toFixed(1)}, spread ${globeLook.spread.toFixed(1)})`);
  t.check(!(await page.evaluate(() => window.__af3.status())), 'home again: a "view restarting" line shows');
  app.checkErrors();
}
