// shot.js <svg> <png> [width px]
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [svgPath, out, w] = process.argv.slice(2);
  const svg = fs.readFileSync(svgPath, 'utf8');
  const vb = /viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg);
  const W = +(w || 1800), H = Math.round(W * vb[4] / vb[3]);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: W, height: H } });
  await p.setContent('<style>html,body{margin:0}svg{display:block;width:' + W + 'px;height:' + H + 'px}</style>' + svg);
  await p.waitForTimeout(300);
  await p.screenshot({ path: out }); await b.close();
})();
