/**
 * The Dormand–Prince pair of order 8 (with the error estimators of orders 5 and 3) and its dense output of
 * order 7: "DOP853" of E. Hairer, S. P. Nørsett and G. Wanner, Solving Ordinary Differential Equations I,
 * 2nd ed., Springer 1993, section II.10, and their Fortran code dop853.f.
 *
 * Every coefficient below is copied, digits as printed, from SciPy 1.18.1's
 * scipy/integrate/_ivp/dop853_coefficients.py (SHA-256
 * 3ab62f5b41eee97eec3a1dfb154e7c80d9200bbeca56961c95ec2ffc04463001), which reproduces dop853.f; the step,
 * the error norm and the dense output are assembled as SciPy's scipy/integrate/_ivp/rk.py does it
 * (`rk_step`, `DOP853._estimate_error_norm`, `DOP853._dense_output_impl` and `Dop853DenseOutput`). SciPy is
 * under the BSD 3-clause licence (see NOTICE.md). The step control that drives these is the core's
 * (core.ts), Hairer's as S20-WO section 7 fixes it.
 *
 * Plain arithmetic on Float64Arrays of any length; nothing here knows of orbits. DOM-free.
 */

/** The stages of a step, the stages with the dense output's three more, and the interpolant's degree. */
export const N_STAGES = 12;
export const N_STAGES_EXTENDED = 16;
export const INTERPOLATOR_POWER = 7;

// ---- the coefficients, from dop853_coefficients.py

const C: readonly number[] = [
  0.0,
  0.526001519587677318785587544488e-01,
  0.789002279381515978178381316732e-01,
  0.118350341907227396726757197510,
  0.281649658092772603273242802490,
  0.333333333333333333333333333333,
  0.25,
  0.307692307692307692307692307692,
  0.651282051282051282051282051282,
  0.6,
  0.857142857142857142857142857142,
  1.0,
  1.0,
  0.1,
  0.2,
  0.777777777777777777777777777778,
];
// A[i][j], the nonzero entries in the file's order
const A_ENTRIES: readonly (readonly [number, number, number])[] = [
  [1, 0, 5.26001519587677318785587544488e-2],
  [2, 0, 1.97250569845378994544595329183e-2],
  [2, 1, 5.91751709536136983633785987549e-2],
  [3, 0, 2.95875854768068491816892993775e-2],
  [3, 2, 8.87627564304205475450678981324e-2],
  [4, 0, 2.41365134159266685502369798665e-1],
  [4, 2, -8.84549479328286085344864962717e-1],
  [4, 3, 9.24834003261792003115737966543e-1],
  [5, 0, 3.7037037037037037037037037037e-2],
  [5, 3, 1.70828608729473871279604482173e-1],
  [5, 4, 1.25467687566822425016691814123e-1],
  [6, 0, 3.7109375e-2],
  [6, 3, 1.70252211019544039314978060272e-1],
  [6, 4, 6.02165389804559606850219397283e-2],
  [6, 5, -1.7578125e-2],
  [7, 0, 3.70920001185047927108779319836e-2],
  [7, 3, 1.70383925712239993810214054705e-1],
  [7, 4, 1.07262030446373284651809199168e-1],
  [7, 5, -1.53194377486244017527936158236e-2],
  [7, 6, 8.27378916381402288758473766002e-3],
  [8, 0, 6.24110958716075717114429577812e-1],
  [8, 3, -3.36089262944694129406857109825],
  [8, 4, -8.68219346841726006818189891453e-1],
  [8, 5, 2.75920996994467083049415600797e1],
  [8, 6, 2.01540675504778934086186788979e1],
  [8, 7, -4.34898841810699588477366255144e1],
  [9, 0, 4.77662536438264365890433908527e-1],
  [9, 3, -2.48811461997166764192642586468],
  [9, 4, -5.90290826836842996371446475743e-1],
  [9, 5, 2.12300514481811942347288949897e1],
  [9, 6, 1.52792336328824235832596922938e1],
  [9, 7, -3.32882109689848629194453265587e1],
  [9, 8, -2.03312017085086261358222928593e-2],
  [10, 0, -9.3714243008598732571704021658e-1],
  [10, 3, 5.18637242884406370830023853209],
  [10, 4, 1.09143734899672957818500254654],
  [10, 5, -8.14978701074692612513997267357],
  [10, 6, -1.85200656599969598641566180701e1],
  [10, 7, 2.27394870993505042818970056734e1],
  [10, 8, 2.49360555267965238987089396762],
  [10, 9, -3.0467644718982195003823669022],
  [11, 0, 2.27331014751653820792359768449],
  [11, 3, -1.05344954667372501984066689879e1],
  [11, 4, -2.00087205822486249909675718444],
  [11, 5, -1.79589318631187989172765950534e1],
  [11, 6, 2.79488845294199600508499808837e1],
  [11, 7, -2.85899827713502369474065508674],
  [11, 8, -8.87285693353062954433549289258],
  [11, 9, 1.23605671757943030647266201528e1],
  [11, 10, 6.43392746015763530355970484046e-1],
  [12, 0, 5.42937341165687622380535766363e-2],
  [12, 5, 4.45031289275240888144113950566],
  [12, 6, 1.89151789931450038304281599044],
  [12, 7, -5.8012039600105847814672114227],
  [12, 8, 3.1116436695781989440891606237e-1],
  [12, 9, -1.52160949662516078556178806805e-1],
  [12, 10, 2.01365400804030348374776537501e-1],
  [12, 11, 4.47106157277725905176885569043e-2],
  [13, 0, 5.61675022830479523392909219681e-2],
  [13, 6, 2.53500210216624811088794765333e-1],
  [13, 7, -2.46239037470802489917441475441e-1],
  [13, 8, -1.24191423263816360469010140626e-1],
  [13, 9, 1.5329179827876569731206322685e-1],
  [13, 10, 8.20105229563468988491666602057e-3],
  [13, 11, 7.56789766054569976138603589584e-3],
  [13, 12, -8.298e-3],
  [14, 0, 3.18346481635021405060768473261e-2],
  [14, 5, 2.83009096723667755288322961402e-2],
  [14, 6, 5.35419883074385676223797384372e-2],
  [14, 7, -5.49237485713909884646569340306e-2],
  [14, 10, -1.08347328697249322858509316994e-4],
  [14, 11, 3.82571090835658412954920192323e-4],
  [14, 12, -3.40465008687404560802977114492e-4],
  [14, 13, 1.41312443674632500278074618366e-1],
  [15, 0, -4.28896301583791923408573538692e-1],
  [15, 5, -4.69762141536116384314449447206],
  [15, 6, 7.68342119606259904184240953878],
  [15, 7, 4.06898981839711007970213554331],
  [15, 8, 3.56727187455281109270669543021e-1],
  [15, 12, -1.39902416515901462129418009734e-3],
  [15, 13, 2.9475147891527723389556272149],
  [15, 14, -9.15095847217987001081870187138],
];
const E3_LESS_B: readonly (readonly [number, number])[] = [
  [0, 0.244094488188976377952755905512],
  [8, 0.733846688281611857341361741547],
  [11, 0.220588235294117647058823529412e-1],
];
const E5_ENTRIES: readonly (readonly [number, number])[] = [
  [0, 0.1312004499419488073250102996e-1],
  [5, -0.1225156446376204440720569753e+1],
  [6, -0.4957589496572501915214079952],
  [7, 0.1664377182454986536961530415e+1],
  [8, -0.3503288487499736816886487290],
  [9, 0.3341791187130174790297318841],
  [10, 0.8192320648511571246570742613e-1],
  [11, -0.2235530786388629525884427845e-1],
];
const D_ENTRIES: readonly (readonly [number, number, number])[] = [
  [0, 0, -0.84289382761090128651353491142e+1],
  [0, 5, 0.56671495351937776962531783590],
  [0, 6, -0.30689499459498916912797304727e+1],
  [0, 7, 0.23846676565120698287728149680e+1],
  [0, 8, 0.21170345824450282767155149946e+1],
  [0, 9, -0.87139158377797299206789907490],
  [0, 10, 0.22404374302607882758541771650e+1],
  [0, 11, 0.63157877876946881815570249290],
  [0, 12, -0.88990336451333310820698117400e-1],
  [0, 13, 0.18148505520854727256656404962e+2],
  [0, 14, -0.91946323924783554000451984436e+1],
  [0, 15, -0.44360363875948939664310572000e+1],
  [1, 0, 0.10427508642579134603413151009e+2],
  [1, 5, 0.24228349177525818288430175319e+3],
  [1, 6, 0.16520045171727028198505394887e+3],
  [1, 7, -0.37454675472269020279518312152e+3],
  [1, 8, -0.22113666853125306036270938578e+2],
  [1, 9, 0.77334326684722638389603898808e+1],
  [1, 10, -0.30674084731089398182061213626e+2],
  [1, 11, -0.93321305264302278729567221706e+1],
  [1, 12, 0.15697238121770843886131091075e+2],
  [1, 13, -0.31139403219565177677282850411e+2],
  [1, 14, -0.93529243588444783865713862664e+1],
  [1, 15, 0.35816841486394083752465898540e+2],
  [2, 0, 0.19985053242002433820987653617e+2],
  [2, 5, -0.38703730874935176555105901742e+3],
  [2, 6, -0.18917813819516756882830838328e+3],
  [2, 7, 0.52780815920542364900561016686e+3],
  [2, 8, -0.11573902539959630126141871134e+2],
  [2, 9, 0.68812326946963000169666922661e+1],
  [2, 10, -0.10006050966910838403183860980e+1],
  [2, 11, 0.77771377980534432092869265740],
  [2, 12, -0.27782057523535084065932004339e+1],
  [2, 13, -0.60196695231264120758267380846e+2],
  [2, 14, 0.84320405506677161018159903784e+2],
  [2, 15, 0.11992291136182789328035130030e+2],
  [3, 0, -0.25693933462703749003312586129e+2],
  [3, 5, -0.15418974869023643374053993627e+3],
  [3, 6, -0.23152937917604549567536039109e+3],
  [3, 7, 0.35763911791061412378285349910e+3],
  [3, 8, 0.93405324183624310003907691704e+2],
  [3, 9, -0.37458323136451633156875139351e+2],
  [3, 10, 0.10409964950896230045147246184e+3],
  [3, 11, 0.29840293426660503123344363579e+2],
  [3, 12, -0.43533456590011143754432175058e+2],
  [3, 13, 0.96324553959188282948394950600e+2],
  [3, 14, -0.39177261675615439165231486172e+2],
  [3, 15, -0.14972683625798562581422125276e+3],
];

/** A[i][j], 16 × 16, zero where the file sets nothing. */
const A: readonly (readonly number[])[] = (() => {
  const a = Array.from({ length: N_STAGES_EXTENDED }, () => new Array<number>(N_STAGES_EXTENDED).fill(0));
  for (const [i, j, v] of A_ENTRIES) a[i][j] = v;
  return a;
})();
/** B = A[N_STAGES, :N_STAGES]. */
const B: readonly number[] = A[N_STAGES].slice(0, N_STAGES);
/** E3: B with a zero appended, less the three entries of the file. */
const E3: readonly number[] = (() => {
  const e = [...B, 0];
  for (const [j, v] of E3_LESS_B) e[j] -= v;
  return e;
})();
/** E5: zero but for the file's eight entries; N_STAGES + 1 long. */
const E5: readonly number[] = (() => {
  const e = new Array<number>(N_STAGES + 1).fill(0);
  for (const [j, v] of E5_ENTRIES) e[j] = v;
  return e;
})();
/** D: INTERPOLATOR_POWER − 3 rows of N_STAGES_EXTENDED; the dense output's first three rows are formed apart. */
const D: readonly (readonly number[])[] = (() => {
  const d = Array.from({ length: INTERPOLATOR_POWER - 3 }, () => new Array<number>(N_STAGES_EXTENDED).fill(0));
  for (const [i, j, v] of D_ENTRIES) d[i][j] = v;
  return d;
})();

/** The tableau as read, for inspection. */
export const DOP853 = { C, A, B, E3, E5, D } as const;

// ---- the step, the error norm and the dense output, as rk.py

/** The right-hand side: writes dy/dt at (t, y) into `out`. */
export type Rhs = (t: number, y: Float64Array, out: Float64Array) => void;

/** Storage for the stages: N_STAGES_EXTENDED rows of n. */
export function stageStore(n: number): Float64Array[] {
  return Array.from({ length: N_STAGES_EXTENDED }, () => new Float64Array(n));
}

/**
 * One step of `rk_step`: K[0] holds f(t, y) on entry; on return K[1 … 11] hold the stages and K[12] holds
 * f(t + h, y_new), the first stage of the next step. Returns y_new. Each stage is y + (Σ K[m]·A[s][m]) · h.
 */
export function dop853Step(f: Rhs, t: number, y: Float64Array, h: number, K: Float64Array[], yNew: Float64Array = new Float64Array(y.length)): Float64Array {
  const n = y.length;
  const ys = new Float64Array(n);
  for (let s = 1; s < N_STAGES; s++) {
    const a = A[s];
    for (let j = 0; j < n; j++) {
      let dy = 0;
      for (let m = 0; m < s; m++) if (a[m] !== 0) dy += K[m][j] * a[m];
      ys[j] = y[j] + dy * h;
    }
    f(t + C[s] * h, ys, K[s]);
  }
  for (let j = 0; j < n; j++) {
    let s = 0;
    for (let m = 0; m < N_STAGES; m++) if (B[m] !== 0) s += K[m][j] * B[m];
    yNew[j] = y[j] + h * s;
  }
  f(t + h, yNew, K[N_STAGES]);
  return yNew;
}

/**
 * `_estimate_error_norm`: with err5 = Kᵀ·E5 / scale and err3 = Kᵀ·E3 / scale (K's first N_STAGES + 1 rows),
 * |h| · ‖err5‖² / √(n (‖err5‖² + 0.01 ‖err3‖²)); 0 when both are 0.
 */
export function dop853ErrorNorm(K: Float64Array[], h: number, scale: Float64Array): number {
  const n = scale.length;
  let e5 = 0, e3 = 0;
  for (let j = 0; j < n; j++) {
    let s5 = 0, s3 = 0;
    for (let m = 0; m <= N_STAGES; m++) {
      if (E5[m] !== 0) s5 += K[m][j] * E5[m];
      if (E3[m] !== 0) s3 += K[m][j] * E3[m];
    }
    s5 /= scale[j]; s3 /= scale[j];
    e5 += s5 * s5; e3 += s3 * s3;
  }
  if (e5 === 0 && e3 === 0) return 0;
  return Math.abs(h) * e5 / Math.sqrt((e5 + 0.01 * e3) * n);
}

/**
 * The dense output of the step just taken from (t, y) over h to yNew, with its stages in K (K[12] the
 * derivative at the step's end): `_dense_output_impl` forms the three extra stages into K[13 … 15] (three
 * evaluations of f) and the seven rows F; the interpolant is `Dop853DenseOutput`. F is copied, so K may be
 * reused afterwards.
 */
export function dop853Dense(f: Rhs, t: number, y: Float64Array, h: number, yNew: Float64Array, K: Float64Array[]): (tau: number) => Float64Array {
  const n = y.length;
  const ys = new Float64Array(n);
  for (let s = N_STAGES + 1; s < N_STAGES_EXTENDED; s++) {
    const a = A[s];
    for (let j = 0; j < n; j++) {
      let dy = 0;
      for (let m = 0; m < s; m++) if (a[m] !== 0) dy += K[m][j] * a[m];
      ys[j] = y[j] + dy * h;
    }
    f(t + C[s] * h, ys, K[s]);
  }
  const F = Array.from({ length: INTERPOLATOR_POWER }, () => new Float64Array(n));
  for (let j = 0; j < n; j++) {
    const dy = yNew[j] - y[j];
    F[0][j] = dy;
    F[1][j] = h * K[0][j] - dy;
    F[2][j] = 2 * dy - h * (K[N_STAGES][j] + K[0][j]);
    for (let r = 0; r < INTERPOLATOR_POWER - 3; r++) {
      let s = 0;
      for (let m = 0; m < N_STAGES_EXTENDED; m++) if (D[r][m] !== 0) s += D[r][m] * K[m][j];
      F[3 + r][j] = h * s;
    }
  }
  const yOld = Float64Array.from(y);
  return (tau: number): Float64Array => {
    const x = (tau - t) / h;
    const out = new Float64Array(n);
    for (let i = 0; i < INTERPOLATOR_POWER; i++) {
      const row = F[INTERPOLATOR_POWER - 1 - i];
      const w = i % 2 === 0 ? x : 1 - x;
      for (let j = 0; j < n; j++) out[j] = (out[j] + row[j]) * w;
    }
    for (let j = 0; j < n; j++) out[j] += yOld[j];
    return out;
  };
}
