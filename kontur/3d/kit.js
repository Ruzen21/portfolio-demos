/* Сгенерировано build-kit.py из implants.mjs, studio.mjs и assembly.json. Не править вручную */
window.DentalKit = function (THREE) {

const impTurn = 2 * Math.PI;
const impClamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
const impMix = (a, b, t) => a + (b-a)*t;
const impEase = x => { const t = impClamp(x); return t*t*(3-2*t); };
const impRange = (a, b, n) => Array.from({length: n+1}, (_, i) => impMix(a,b,i/n));

function impLinear(points, x) {
  let i = 1;
  while (i < points.length-1 && x > points[i][0]) i++;
  const [a, v] = points[i-1];
  const [b, w] = points[i];
  return impMix(v,w,impClamp((x-a)/(b-a)));
}

function impOutline(points, x) {
  let i = 1;
  while (i < points.length-1 && x > points[i][0]) i++;
  const [a, v] = points[i-1];
  const [b, w] = points[i];
  const [pa,pv] = points[Math.max(0,i-2)];
  const [nb,nw] = points[Math.min(points.length-1,i+1)];
  const t = impClamp((x-a)/(b-a));
  const t2 = t*t, t3 = t2*t;
  const m = (w-pv)/(b-pa)*(b-a);
  const n = (nw-v)/(nb-a)*(b-a);
  return (2*t3-3*t2+1)*v+(t3-2*t2+t)*m+(-2*t3+3*t2)*w+(t3-t2)*n;
}

function impMeshBuilder() {
  const xyz = [], rgb = [], triangles = [], keys = new Map();
  return {
    vertex(p, tone = [1,1,1]) {
      const key = p.map(v => Math.round(v*1e7)).join(',');
      if (keys.has(key)) return keys.get(key);
      const i = xyz.length/3;
      keys.set(key,i);
      xyz.push(...p);
      rgb.push(...tone);
      return i;
    },
    triangle(a,b,c,material = 0) {
      if (a === b || b === c || a === c) return;
      triangles.push([a,b,c,material]);
    },
    mesh(name, materials, vertexColors = false) {
      const geometry = new THREE.BufferGeometry();
      const index = [];
      let material = -1, start = 0;
      for (const [a,b,c,current] of triangles) {
        if (material !== current) {
          if (material !== -1) geometry.addGroup(start,index.length-start,material);
          material = current;
          start = index.length;
        }
        index.push(a,b,c);
      }
      geometry.addGroup(start,index.length-start,material);
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz,3));
      if (vertexColors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb,3));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry,materials);
      mesh.name = name;
      return mesh;
    }
  };
}

function impLoft(builder, a, b, material = 0, closed = true, reverse = false) {
  const n = Math.max(a.length,b.length);
  const intervals = closed ? n : n-1;
  for (let j = 0; j < intervals; j++) {
    const k = (j+1)%n;
    const ai = a[j%a.length], ak = a[k%a.length];
    const bi = b[j%b.length], bk = b[k%b.length];
    if (reverse) {
      builder.triangle(ai,ak,bi,material);
      builder.triangle(ak,bk,bi,material);
    } else {
      builder.triangle(ai,bi,ak,material);
      builder.triangle(ak,bi,bk,material);
    }
  }
}

function impRadial(y, r, a) {
  return [r*Math.cos(a),y,r*Math.sin(a)];
}

function impRing(builder, y, radius, n) {
  if (radius === 0) return [builder.vertex([0,y,0])];
  return Array.from({length:n}, (_,j) => {
    const a = impTurn*j/n;
    return builder.vertex(impRadial(y,typeof radius === 'number' ? radius : radius(a),a));
  });
}

function impLathe(name, materials, profiles, n = 96) {
  const builder = impMeshBuilder();
  let previous;
  for (const [y,r,mat = 0] of profiles) {
    const current = impRing(builder,y,r,n);
    if (previous) impLoft(builder,previous,current,mat);
    previous = current;
  }
  const group = new THREE.Group();
  group.name = name;
  group.add(builder.mesh(name,materials));
  return group;
}

function impMetal(name, color, roughness) {
  return new THREE.MeshStandardMaterial({name,color,roughness,metalness:1});
}

const impThreadProfile = [
  [0,0],[.10,0],[.15,.03],[.205,.28],[.27,.82],[.31,.98],[.37,1],
  [.41,.97],[.49,.83],[.66,.47],[.84,.12],[.96,.015],[1,0]
];

const impMetricProfile = [
  [0,0],[.079,0],[.113,.035],[.15,.145],[.414,.935],[.446,1],
  [.554,1],[.586,.935],[.85,.145],[.887,.035],[.921,0],[1,0]
];

function impThread(y, a, pitch, starts, phase, profile = impThreadProfile) {
  const t = y/pitch + starts*a/impTurn + phase;
  return impLinear(profile,t-Math.floor(t));
}

function impFixtureRadius(y,a) {
  if (y <= -10) return 0;
  const edge = impClamp((y+10)/.54);
  const rounded = Math.sqrt(edge*(2-edge));
  const mainEnd = 1-impEase((y+1.76)/.34);
  const thread = impThread(y,a,.8,2,.09);
  const outer = 1.50 + .50*impClamp((y+9.65)/8.15);
  const phase = 3*(a + .065*(y+8.5))/impTurn;
  const fluteAngle = Math.abs(phase-Math.round(phase))*impTurn/3;
  const flute = impLinear([[0,1],[.105,1],[.16,.89],[.225,.12],[.255,0],[.5,0]],fluteAngle);
  const fluteEnd = impEase((y+9.91)/.32)*(1-impEase((y+7.05)/.62));
  const microPhase = (y+1.49)/.10;
  const microGroove = impLinear([[0,0],[.21,0],[.42,.94],[.56,1],[.79,0],[1,0]],microPhase-Math.floor(microPhase));
  const microFade = impEase((y+1.51)/.13)*(1-impEase((y+.50)/.10));
  const neckChamfer = impLinear([[-.08,0],[-.045,.005],[-.015,.026],[0,.052]],y);
  return rounded*(outer - .35*(1-thread)*mainEnd - (.28+.20*thread)*flute*fluteEnd - .055*microGroove*microFade - neckChamfer);
}

const impConeDepth = -1.65;
const impScrewSeat = 2.60;
const impConeTopRadius = 1.285;
const impConeSlope = Math.tan(5.5*Math.PI/180);
const impFixtureLevels = [
  ...impRange(-10,-1.5,170),
  ...impRange(-1.5,-.4,66).slice(1),
  ...[-.32,-.24,-.16,-.08,-.045,-.015,0]
];

function impHex(a, blend = 1) {
  const sector = Math.PI/3;
  const t = a - Math.floor(a/sector)*sector - sector/2;
  const ideal = Math.cos(sector/2)/Math.cos(t);
  return impMix(1,ideal,blend);
}

function impConeRadius(y,a) {
  const taper = impConeTopRadius + y*impConeSlope;
  const hexBlend = impEase((-y-1.02)/.31);
  return taper*impHex(a,hexBlend);
}

function impShaftRadius(y,a) {
  const blend = impEase((-y-4.40)/.16);
  const tip = impLinear([[-7.4,.49],[-7.35,.56],[-7.20,.64],[-7.05,.70],[-6.94,1],[-4.35,1]],y);
  return impMix(.675,.605+.195*impThread(y,a,.35,1,.31,impMetricProfile),blend)*tip;
}

function makeFixture() {
  const titanium = impMetal('Sandblasted titanium',0x8e9196,.42);
  const collar = impMetal('Polished titanium collar',0xa9acb1,.12);
  const socket = impMetal('Machined titanium socket',0x92969c,.30);
  const outside = impFixtureLevels.map(y => [y,y === -10 ? 0 : a => impFixtureRadius(y,a),y>-.3999 ? 1 : 0]);
  const inside = [
    [0,impConeTopRadius+.052,1],[-.024,impConeTopRadius+.019,1],
    ...impRange(-.06,impConeDepth,33).map(y => [y,a => impConeRadius(y,a),2]),
    [impConeDepth,.716,2],[-1.70,.70,2],
    ...impRange(-1.75,-4.89,126).map(y => [y,a => impShaftRadius(y-impScrewSeat,a)+.022,2]),
    [-4.94,.43,2],[-4.965,.38,2],[-4.965,0,2]
  ];
  return impLathe('implant-fixture',[titanium,collar,socket],[...outside,...inside]);
}

function impPostRadius(y,a) {
  const axial = impLinear([[2,1.86],[2.07,1.802],[6.93,1.547],[6.975,1.526],[7,1.481]],y);
  const c = Math.cos(a-.20);
  if (c < .01) return axial;
  const flat = (1.588-(y-2)*.050)/c;
  const distance = axial-flat;
  const rounded = .032;
  if (distance <= -rounded) return axial;
  if (distance >= rounded) return flat;
  return axial-(distance+rounded)**2/(4*rounded);
}

function makeAbutment() {
  const gold = impMetal('Satin titanium nitride',0xc9a15a,.22);
  const metal = impMetal('Polished titanium nitride shoulder',0xc9a15a,.17);
  const profiles = [
    [impConeDepth,.71],[impConeDepth,a => impConeRadius(impConeDepth,a)-.043],
    [-1.624,a => impConeRadius(-1.624,a)-.013],
    ...impRange(-1.60,-.06,32).map(y => [y,a => impConeRadius(y,a)-.004]),
    [-.02,impConeTopRadius+.016,1],[0,impConeTopRadius+.040,1],
    [0,1.95,1],[.023,1.982,1],[.065,2.007,1],
    [.21,2.078],[.45,2.145],[.72,2.204],[1,2.255],[1.24,2.285],
    [1.52,2.300],[1.71,2.296],[1.88,2.285],[1.965,2.266,1],
    [2,2.228,1],[2,1.935,1],[2,a => impPostRadius(2,a),1],
    ...impRange(2.07,6.93,35).map(y => [y,a => impPostRadius(y,a)]),
    [6.975,a => impPostRadius(6.975,a),1],[7,a => impPostRadius(7,a),1],
    [7,1.065,1],[6.967,1.034,1],[6.92,1.020],
    [2.65,1.020],[impScrewSeat,1.003,1],[impScrewSeat,.742,1],
    [2.56,.700,1],[-1.615,.700],[-1.647,.705]
  ];
  // The through-hole joins its two faces, so connect the end back to the first ring.
  return impLathe('abutment',[gold,metal],[...profiles,profiles[0]]);
}

function makeScrew() {
  const metal = impMetal('Polished titanium',0xa7aaaf,.16);
  const recess = impMetal('Machined driver recess',0x93969d,.28);
  const outside = impRange(-7.4,-4.35,100).map(y => [y,a => impShaftRadius(y,a)]);
  return impLathe('abutment-screw',[metal,recess],[
    [-7.4,0],...outside,[-.06,.675],[-.018,.682],[0,.709],
    [0,.955],[.025,.986],[.058,1],[.508,1],[.565,.984],[.60,.941],
    [.60,a => .617*impHex(a),1],[.553,a => .569*impHex(a),1],
    [.19,a => .569*impHex(a),1],[.148,a => .531*impHex(a),1],[.148,0,1]
  ]);
}

const impCrownX = [[0,2.215],[.07,2.278],[.27,2.326],[.63,2.67],[1.35,3.72],[2.32,4.79],[3.50,5.32],[4.40,5.50],[5.18,5.34],[5.55,5.00]];
const impCrownZ = [[0,2.215],[.07,2.278],[.27,2.301],[.63,2.59],[1.35,3.46],[2.32,4.09],[3.50,4.53],[4.40,4.65],[5.18,4.47],[5.55,4.23]];
const impCusps = [
  [-2.66,2.13,1.67,2.24,1.62],
  [.53,2.64,1.52,1.83,1.46],
  [3.28,1.04,1.35,1.48,1.51],
  [1.65,-2.45,1.83,1.95,1.58],
  [-2.23,-2.41,1.94,1.91,1.74]
];

function impSquircle(a,rx,rz,power) {
  const c = Math.cos(a), s = Math.sin(a);
  const r = (Math.abs(c)**power+Math.abs(s)**power)**(-1/power);
  return [rx*c*r,rz*s*r];
}

function impCrownSide(a,y,natural) {
  let rx = impOutline(impCrownX,y);
  let rz = impOutline(impCrownZ,y);
  if (natural && y < 2.6) {
    const neck = 1-impEase(y/2.6);
    rx += neck*1.68;
    rz += neck*1.17;
  }
  const modelScale = impEase(y/3);
  const [x,z] = impSquircle(a,rx,rz,impMix(2,2.75,modelScale));
  const bodyTexture = modelScale*(.026*Math.cos(5*a-.74) + .017*Math.sin(3*a+.18) + .013*Math.sin(7*a+.8));
  const shoulder = impEase((y-3.25)/2.30)*(.118*Math.sin(2*a+.36)+.067*Math.cos(3*a-.4));
  return [x*(1+bodyTexture)+.13*modelScale,y+shoulder,z*(1+bodyTexture)-.11*modelScale];
}

function impCrownTop(a,t) {
  const [x,y,z] = impCrownSide(a,5.55,false);
  const px = x*t, pz = z*t;
  let relief = 0, strongest = 0;
  for (const [cx,cz,h,sx,sz] of impCusps) {
    const lobe = h*Math.exp(-(((px-cx)/sx)**2+((pz-cz)/sz)**2));
    strongest = Math.max(strongest,lobe);
    relief += lobe;
  }
  const fissure = .28*Math.exp(-(((pz-(.18*Math.sin(px*1.2)-.10))/.31)**2))
    * Math.exp(-(((px-.15)/3.8)**6));
  const branch = .18*Math.exp(-(((px+.58-.23*pz)/.34)**2))*Math.exp(-(((pz-.65)/2.9)**4));
  const rim = .42*Math.exp(-(((t-.83)/.11)**2));
  const table = 5.66 + .65*strongest + .37*relief + rim - fissure - branch;
  const roundOver = impEase((1-t)/.24);
  return [px,impMix(y,table,roundOver),pz];
}

function impCrownEnamel(builder,natural,n = 96) {
  const angles = impRange(0,impTurn,n).slice(0,-1);
  const levels = [...[0,.035,.07,.135,.27],...impRange(.36,5.55,44)];
  const rings = levels.map(y => angles.map(a => builder.vertex(impCrownSide(a,y,natural))));
  for (let i = 1; i < rings.length; i++) impLoft(builder,rings[i-1],rings[i]);
  let maxY = -Infinity;
  for (const t of impRange(0,1,42)) {
    for (const a of angles) maxY = Math.max(maxY,impCrownTop(a,t)[1]);
  }
  let last = rings.at(-1);
  for (const t of impRange(1,0,42).slice(1)) {
    const ring = angles.map(a => {
      const p = impCrownTop(a,t);
      p[1] = 5.55 + (p[1]-5.55)*(7.5-5.55)/(maxY-5.55);
      return builder.vertex(p);
    });
    impLoft(builder,last,ring);
    last = ring;
  }
  return rings[0];
}

function impCeramic(name,color,roughness,tint,transmission,coat,thickness,attenuationColor,ior) {
  const material = new THREE.MeshPhysicalMaterial({
    name,color,roughness,transmission,clearcoat:coat,clearcoatRoughness:.1,
    thickness,attenuationColor,attenuationDistance:7,ior
  });
  material.userData.browserTint = tint;
  return material;
}

function makeCrown() {
  const ceramic = impCeramic('Glazed A1 zirconia',0xeee9df,.18,'#ECE6DA',.15,.6,1.2,0xe8d9c0,1.6);
  const interior = new THREE.MeshStandardMaterial({name:'Milled zirconia intaglio',color:0xe7decc,roughness:.44});
  const builder = impMeshBuilder();
  let last = impCrownEnamel(builder,false);
  const profiles = [
    [0,a => impPostRadius(2,a)+.040],
    [.045,a => impPostRadius(2.045,a)+.030],
    ...impRange(.07,4.93,35).map(y => [y,a => impPostRadius(y+2,a)+.016]),
    [4.975,a => impPostRadius(6.975,a)+.023],
    [5.038,1.48],[5.095,1.415],[5.095,0]
  ];
  for (const [y,r] of profiles) {
    const ring = impRing(builder,y,r,96);
    impLoft(builder,ring,last,1);
    last = ring;
  }
  const group = new THREE.Group();
  group.name = 'crown-molar';
  group.add(builder.mesh('crown-molar',[ceramic,interior]));
  return group;
}

function makeTooth() {
  const enamel = impCeramic('Natural warm enamel',0xede6d6,.22,'#EDE6D6',.15,.45,.9,0xe8d9c0,1.61);
  const cervical = new THREE.MeshStandardMaterial({name:'Cervical enamel',color:0xe6d9bf,roughness:.32});
  const dentin = new THREE.MeshStandardMaterial({name:'Matte root dentin',color:0xe3d3b4,roughness:.55});
  const builder = impMeshBuilder();
  const n = 96;
  const angles = impRange(0,impTurn,n).slice(0,-1);
  let last = impCrownEnamel(builder,true,n);
  const coordinates = (y,a) => {
    const t = impEase(-y/2.7);
    const [x,z] = impSquircle(a,impMix(3.895,3.56,t),impMix(3.385,2.45,t),impMix(2,2.47,t));
    return [x,y + .43*t*Math.sin(a)**6,z];
  };
  for (const y of [-.16,-.34,-.58,-.90,-1.30,-1.75,-2.18,-2.70]) {
    const ring = angles.map(a => builder.vertex(coordinates(y,a)));
    impLoft(builder,ring,last,y >= -.34 ? 1 : 2);
    last = ring;
  }
  const bridgePoints = impRange(1,-1,16).map(t => [0,-2.27+.50*(1-t*t),2.45*t]);
  const bridge = bridgePoints.map(p => builder.vertex(p));
  for (const side of [-1,1]) {
    const start = side === -1 ? n/4 : 3*n/4;
    const indices = Array.from({length:n/2+1},(_,i) => (start+i)%n);
    const sideBridge = side === -1 ? bridge.slice(1,-1).reverse() : bridge.slice(1,-1);
    const sideBridgePoints = side === -1 ? bridgePoints.slice(1,-1).reverse() : bridgePoints.slice(1,-1);
    let previous = [...indices.map(i => last[i]),...sideBridge];
    const branchPoints = [...indices.map(i => coordinates(-2.7,angles[i])),...sideBridgePoints];
    for (const t of impRange(0,1,31).slice(1)) {
      const rootLength = side === -1 ? 12 : 11.35;
      const rootCenter = side*(1.78+.68*impEase(t/.62))+.36*t*t;
      const drift = (side === -1 ? -.52 : .59)*t*t;
      const radius = Math.sqrt(Math.max(0,1-t*t))*(1-.53*t);
      const blend = impEase(t/.42);
      const ring = branchPoints.map(([x,y,z]) => {
        const a = Math.atan2(z/2.45,(x-side*1.7)/1.81);
        const lobed = 1+.056*Math.cos(3*a + side*.3)-.068*Math.cos(2*a);
        const targetX = rootCenter + 1.47*radius*Math.cos(a)*lobed;
        const targetZ = drift + 1.92*radius*Math.sin(a)*lobed;
        return builder.vertex([
          impMix(x,targetX,blend),
          impMix(y,-rootLength,t),
          impMix(z,targetZ,blend)
        ]);
      });
      impLoft(builder,ring,previous,2);
      previous = ring;
    }
  }
  const group = new THREE.Group();
  group.name = 'tooth-molar';
  group.add(builder.mesh('tooth-molar',[enamel,cervical,dentin]));
  return group;
}

const impBoneLower = impRange(-14,-12.5,8);
const impBoneBase = impRange(-12.5,-10,22);
const impBoneBody = impFixtureLevels.filter(y => y >= -10 && y <= -1.5);
const impBoneNeck = impFixtureLevels.filter(y => y >= -1.5);
const impBoneCore = [...impBoneBase,...impBoneBody.slice(1)];
const impBoneOutside = [...impBoneLower,...impBoneCore.slice(1),...impBoneNeck.slice(1)];
const impBoneOuter = (y,a) => {
  const foot = 1-impEase((y+14)/.46);
  const crown = impEase((y+4.5)/4.5);
  const rx = 8-.095*foot-.23*crown;
  const rz = 6-.09*foot-.25*crown;
  return impSquircle(a,rx,rz,4.6+.40*crown);
};
const impBoneInset = (y,a) => {
  const [x,z] = impBoneOuter(y,a);
  return [x-1.5*x/8,z-1.5*z/6];
};
const impBoneBore = (y,a) => {
  if (y <= -10) return [0,0];
  const r = impFixtureRadius(y,a)+.021*impEase((y+10)/.17);
  return [r*Math.cos(a),r*Math.sin(a)];
};
const impBoneZero = () => [0,0];

function impBoneBand(builder, a, b, material = 0, reverse = false) {
  if (a.length === b.length || a.length === 1 || b.length === 1) {
    impLoft(builder,a,b,material,false,reverse);
    return;
  }
  let i = 0, j = 0;
  const face = reverse
    ? (k,l,m) => builder.triangle(k,m,l,material)
    : (k,l,m) => builder.triangle(k,l,m,material);
  while (i < a.length-1 || j < b.length-1) {
    const ti = i < a.length-1 ? (i+1)/(a.length-1) : Infinity;
    const tj = j < b.length-1 ? (j+1)/(b.length-1) : Infinity;
    if (ti < tj) {
      face(a[i],b[j],a[i+1]);
      i++;
    } else {
      face(a[i],b[j],b[j+1]);
      j++;
    }
  }
}

function impBoneRing(builder,y,profile,n = 12) {
  return impRange(Math.PI,impTurn,n).map((a,j) => {
    const [x,z] = profile(y,a);
    return builder.vertex([x,y,j === 0 || j === n ? 0 : z]);
  });
}

function impBoneWall(builder,levels,profile,n,reverse = false) {
  const rings = levels.map(y => impBoneRing(builder,y,profile,n));
  for (let i = 1; i < rings.length; i++) impBoneBand(builder,rings[i-1],rings[i],0,reverse);
}

function impBoneCap(builder,y,inner,outer,top,innerN = 12,outerN = 12) {
  impBoneBand(builder,impBoneRing(builder,y,inner,innerN),impBoneRing(builder,y,outer,outerN),0,top);
}

function impCellNoise(i,j,salt) {
  const value = Math.sin(i*127.1 + j*311.7 + salt*78.23)*43758.5453123;
  return value - Math.floor(value);
}

function impTrabecular(x,y) {
  const u = x/.77, v = y/.89;
  const x0 = Math.floor(u), y0 = Math.floor(v);
  let first = Infinity, second = Infinity;
  for (let j = y0-1; j <= y0+1; j++) {
    for (let i = x0-1; i <= x0+1; i++) {
      const dx = i+.14+.72*impCellNoise(i,j,1)-u;
      const dy = j+.13+.74*impCellNoise(i,j,2)-v;
      const d = dx*dx+dy*dy;
      if (d < first) { second = first; first = d; }
      else if (d < second) second = d;
    }
  }
  const center = Math.sqrt(second)-Math.sqrt(first);
  const pore = impEase((center-.12)/.34);
  const mottling = .022*Math.sin(11.2*x+5.2*y)*Math.sin(4.8*x-7.8*y);
  return [pore,mottling];
}

function impBoneCheek(builder,levels,inner,outer,material = 1,porous = false) {
  for (const side of [-1,1]) {
    const a = side === -1 ? Math.PI : impTurn;
    let last;
    for (let i = 0; i < levels.length; i++) {
      const y = levels[i];
      const [x0] = inner(y,a), [x1] = outer(y,a);
      const n = porous && i !== 0 && i !== levels.length-1 ? 17 : 1;
      const row = impRange(0,1,n).map(t => {
        const x = impMix(x0,x1,t);
        const fade = impEase(t/.10)*impEase((1-t)/.10)
          * impEase((y-levels[0])/.29)*impEase((levels.at(-1)-y)/.29);
        const [pore,mottling] = porous && fade > 0 ? impTrabecular(x,y) : [0,0];
        const depth = -fade*.095*pore;
        const tone = impClamp(1 + fade*(-.022-.36*pore+mottling));
        return builder.vertex([x,y,depth],[tone,tone*.994,tone*.982]);
      });
      if (last) impBoneBand(builder,last,row,material,side === 1);
      last = row;
    }
  }
}

function makeBone() {
  const cortical = new THREE.MeshStandardMaterial({name:'Ivory cortical bone',color:0xe8dfcc,roughness:.60});
  const corticalCut = new THREE.MeshStandardMaterial({name:'Matte cortical cut',color:0xf0e8d8,roughness:.69});
  const cancellous = new THREE.MeshStandardMaterial({name:'Cancellous bone',color:0xd9c9a6,roughness:.75,vertexColors:true});
  const cancellousCut = new THREE.MeshStandardMaterial({name:'Exposed trabecular bone',color:0xe2d3b2,roughness:.79,vertexColors:true});
  const gum = new THREE.MeshStandardMaterial({name:'Soft dusty rose gingiva',color:0xc48a86,roughness:.50});
  const gumCut = new THREE.MeshStandardMaterial({name:'Matte gingival cut',color:0xd49e98,roughness:.66});

  const compact = impMeshBuilder();
  impBoneWall(compact,impBoneOutside,impBoneOuter,12);
  impBoneWall(compact,impBoneCore,impBoneInset,12,true);
  impBoneWall(compact,impBoneNeck,impBoneBore,48,true);
  impBoneCap(compact,-14,impBoneZero,impBoneInset,false);
  impBoneCap(compact,-14,impBoneInset,impBoneOuter,false);
  impBoneCap(compact,-12.5,impBoneZero,impBoneInset,true);
  impBoneCap(compact,-1.5,impBoneBore,impBoneInset,false,48,12);
  impBoneCap(compact,0,impBoneBore,impBoneInset,true,48,12);
  impBoneCap(compact,0,impBoneInset,impBoneOuter,true);
  impBoneCheek(compact,impBoneLower,impBoneZero,impBoneInset);
  impBoneCheek(compact,impBoneOutside,impBoneInset,impBoneOuter);
  impBoneCheek(compact,impBoneNeck,impBoneBore,impBoneInset);

  const porous = impMeshBuilder();
  impBoneWall(porous,impBoneCore,impBoneInset,12);
  impBoneWall(porous,impBoneBody,impBoneBore,48,true);
  impBoneCap(porous,-12.5,impBoneZero,impBoneInset,false);
  impBoneCap(porous,-1.5,impBoneBore,impBoneInset,true,48,12);
  impBoneCheek(porous,impBoneCore,impBoneBore,impBoneInset,1,true);

  const gingiva = impMeshBuilder();
  const gingivaLevels = [0,.035,.08,.16,.32,.60,.94,1.28,1.64,1.91,2.13,2.31,2.41,2.47,2.5];
  const gumOuter = (y,a) => {
    const rounding = impLinear([[0,.10],[.16,0],[1.64,-.07],[2.13,.035],[2.41,.25],[2.50,.47]],y);
    const crest = .17*Math.cos(2*a+.4)*Math.sin(Math.PI*y/2.5)**2;
    return impSquircle(a,7.77-rounding+crest,5.75-rounding,4.88);
  };
  const gumInner = (y,a) => {
    const collar = impOutline([[0,2.025],[.32,2.135],[.75,2.232],[1.25,2.312],[1.53,2.325],[1.9,2.315],[2.14,2.33],[2.50,2.54]],y);
    const r = collar + .03*impEase((y-2.38)/.12);
    return [r*Math.cos(a),r*Math.sin(a)];
  };
  impBoneWall(gingiva,gingivaLevels,gumOuter,48);
  impBoneWall(gingiva,gingivaLevels,gumInner,48,true);
  impBoneCap(gingiva,0,gumInner,gumOuter,false,48,48);
  impBoneCap(gingiva,2.5,gumInner,gumOuter,true,48,48);
  impBoneCheek(gingiva,gingivaLevels,gumInner,gumOuter);

  const group = new THREE.Group();
  group.name = 'bone-section';
  group.add(compact.mesh('bone-cortical',[cortical,corticalCut]));
  group.add(porous.mesh('bone-cancellous',[cancellous,cancellousCut],true));
  group.add(gingiva.mesh('gum',[gum,gumCut]));
  return group;
}


// Anterior ceramics, aligner, and matched occlusion models. Dimensions are in mm.
const arcWidths = [8.55, 6.65, 7.7, 7.15, 7.5, 10.5, 9.9];
const arcDepths = [6.5, 5.85, 7.35, 8.15, 8.55, 10.4, 10.2];
const arcLowerWidths = [5.4, 5.85, 6.8, 7.15, 7.5, 10.9, 10.1];
const arcMaxillary = new THREE.CatmullRomCurve3([
  [-28.1, -31], [-26.1, -16], [-23.4, -2], [-19.0, 9.1], [-11.0, 17.0], [0, 19.9],
  [11.0, 17.0], [19.0, 9.1], [23.4, -2], [26.1, -16], [28.1, -31],
].map(([x, z]) => new THREE.Vector3(x, 0, z)));
arcMaxillary.arcLengthDivisions = 1024;
const arcPathLength = arcMaxillary.getLength();

function arcNamedGroup(name) {
  const group = new THREE.Group();
  group.name = name;
  return group;
}

function arcFrame(s, lower = false) {
  const t = THREE.MathUtils.clamp(0.5 + s / arcPathLength, 0.001, 0.999);
  const point = arcMaxillary.getPointAt(t);
  const tangent = arcMaxillary.getTangentAt(t);
  if (lower) {
    point.x *= 0.955;
    point.z = point.z * 0.98 - 2.78 + 1.13 * THREE.MathUtils.smoothstep(Math.abs(s), 14, 28);
    tangent.x *= 0.955;
    tangent.z *= 0.98;
    tangent.normalize();
  }
  return { point, tangent, front: new THREE.Vector3(-tangent.z, 0, tangent.x) };
}

function arcGeometry(positions, indices, colors) {
  let volume = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = 3 * indices[i], b = 3 * indices[i + 1], c = 3 * indices[i + 2];
    volume += positions[a] * (positions[b + 1] * positions[c + 2] - positions[b + 2] * positions[c + 1])
      + positions[a + 1] * (positions[b + 2] * positions[c] - positions[b] * positions[c + 2])
      + positions[a + 2] * (positions[b] * positions[c + 1] - positions[b + 1] * positions[c]);
  }
  if (volume < 0) {
    for (let i = 0; i < indices.length; i += 3) {
      [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function arcBridge(indices, a, b, c, d) {
  indices.push(a, b, c, a, c, d);
}

function arcSignedPower(value, power) {
  return Math.sign(value) * Math.pow(Math.abs(value), power);
}

function arcToothLayout(lower, before) {
  const widths = lower ? arcLowerWidths : arcWidths;
  const teeth = [];
  for (const sign of [-1, 1]) {
    let distance = 0;
    for (let type = 0; type < widths.length; type++) {
      const w = widths[type];
      const s = sign * (distance + w / 2);
      distance += w - (type < 2 ? 0.16 : 0.12);
      const { point, tangent, front } = arcFrame(s, lower);
      let yaw = Math.atan2(-tangent.z, tangent.x);
      let heightShift = 0;
      if (before && !lower && type === 0) point.x += sign * 0.735;
      if (before && !lower && type === 1) {
        point.x += sign * 0.38;
        point.addScaledVector(front, sign === 1 ? -0.99 : -0.50);
        yaw += sign === 1 ? 0.44 : -0.08;
      }
      if (before && lower && type < 2) {
        yaw += sign * (type === 0 ? 0.37 : -0.30);
        const labialOffset = type === 0 ? (sign === 1 ? -0.38 : -0.75) : -sign * 0.74;
        point.addScaledVector(front, labialOffset);
        point.x -= sign * (type === 0 ? 0.12 : 0.25);
        heightShift = type === 0 ? sign * 0.36 : -sign * 0.29;
      }
      const gingiva = (lower ? [7.65, 7.80, 8.0, 7.2, 7.1, 6.9, 7.0] : [9.0, 8.15, 9.1, 7.45, 7.25, 7.1, 7.2])[type];
      const tip = (lower ? [0.37, 0.25, 0.44, 0.16, 0.04, 0.08, 0.10] : [0.65, 0.19, 0.59, 0.18, 0.08, 0.09, 0.10])[type];
      point.y = lower ? -gingiva - 1.13 : gingiva + 1.13;
      teeth.push({
        type, sign, s, w, point, yaw, lower,
        d: arcDepths[type] * (lower && type < 5 ? 0.9 : 1),
        h: gingiva + 1.13 + tip + heightShift,
        chipped: before && !lower && type === 0 && sign === -1,
      });
    }
  }
  teeth.sort((a, b) => a.s - b.s);
  for (let i = 0; i < teeth.length; i++) {
    const tooth = teeth[i];
    tooth.contacts = [teeth[i - 1], teeth[i + 1]].filter(Boolean).map(neighbor => {
      const side = neighbor.point.clone().sub(tooth.point).setY(0);
      const limit = side.length() * tooth.w / (tooth.w + neighbor.w) - 0.04;
      side.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -tooth.yaw);
      return { side, limit };
    });
  }
  return teeth;
}

function arcEnamel(before) {
  const enamel = new THREE.MeshPhysicalMaterial({
    name: before ? 'Natural enamel A3.5' : 'Natural enamel A1',
    color: before ? '#E4D2AA' : '#EEE8DB',
    roughness: before ? 0.24 : 0.21, metalness: 0,
    clearcoat: before ? 0.18 : 0.29, clearcoatRoughness: 0.19,
    vertexColors: true,
  });
  return enamel;
}

function arcTooth(tooth, material) {
  const { type, sign, w, d, h, lower, chipped } = tooth;
  const incisor = type < 2;
  const canine = type === 2;
  const posterior = type > 2;
  const molar = type > 4;
  const n = 32;
  const p = [], ix = [], rgb = [];
  const profile = incisor ? [
    [0.02, 0.63, 0.68], [0.13, 0.72, 0.82], [0.29, 0.85, 0.98],
    [0.48, 0.95, 1.02], [0.68, 1.00, 0.92], [0.83, 0.99, 0.72],
    [0.93, 0.96, 0.56], [0.97, 0.91, 0.43], [0.99, 0.84, 0.23],
    [1, 0.64, 0.11], [1.001, 0.30, 0.06],
  ] : canine ? [
    [0.02, 0.62, 0.68], [0.14, 0.74, 0.86], [0.34, 0.89, 1.00],
    [0.51, 1.00, 1.00], [0.68, 0.94, 0.90], [0.80, 0.81, 0.74],
    [0.89, 0.65, 0.58], [0.95, 0.48, 0.43], [0.98, 0.31, 0.28],
    [0.995, 0.17, 0.15], [0.999, 0.08, 0.07],
  ] : [
    [0.02, 0.66, 0.70], [0.13, 0.76, 0.80], [0.28, 0.88, 0.91],
    [0.45, 0.98, 1.00], [0.61, 1.00, 0.99], [0.73, 0.99, 0.96],
    [0.83, 0.93, 0.89], [0.88, 0.82, 0.81], [0.91, 0.68, 0.67],
    [0.91, 0.51, 0.50], [0.90, 0.34, 0.33], [0.89, 0.17, 0.17],
  ];

  function surfaceHeight(t, u, v) {
    let y = t * h;
    if (incisor) {
      const edge = THREE.MathUtils.smoothstep(t, 0.65, 1);
      y -= edge * (type === 0 ? 0.46 : 0.63) * (Math.abs(u) ** 2.4 + 0.27 * sign * u);
      if (chipped) y -= edge * 0.73 * Math.exp(-((u - 0.56) ** 2) / 0.043);
    } else if (posterior) {
      const blend = THREE.MathUtils.smoothstep(t, 0.56, 0.86);
      const lobes = molar ? [
        [-0.42, 0.49, 0.86], [0.43, 0.45, 0.93], [-0.39, -0.43, 0.78], [0.40, -0.43, 0.76],
        ...(type === 5 ? [[0.72, 0.10, 0.44]] : []),
      ] : [[0.06, 0.5, 0.96], [-0.09, -0.46, type === 3 ? 0.58 : 0.76]];
      const cusps = Math.max(...lobes.map(([a, b, amplitude]) => amplitude * Math.exp(-((u - a) ** 2 + (v - b) ** 2) / (molar ? 0.165 : 0.24))));
      const fissure = 0.26 * Math.exp(-((v + 0.08 * Math.sin(7 * u)) ** 2) / 0.022);
      y += blend * (cusps - fissure - 0.48);
    }
    return y * (lower ? 1 : -1);
  }

  for (const [t, sx, sz] of profile) {
    for (let j = 0; j < n; j++) {
      const angle = j / n * 2 * Math.PI;
      const u = sx * arcSignedPower(Math.cos(angle), incisor ? 0.67 : molar ? 0.67 : 0.88);
      const v = sz * arcSignedPower(Math.sin(angle), incisor ? 0.76 : 0.80);
      const labial = Math.max(0, Math.sin(angle));
      const lobes = incisor ? 0.05 * Math.cos(2 * Math.PI * u * 1.15) * labial : 0.07 * labial;
      let x = w / 2 * u - (canine ? sign * 0.48 * t * t : 0);
      let z = d / 2 * v + (incisor ? t * 0.59 : -0.10 * t) + lobes;
      for (const { side, limit } of tooth.contacts) {
        const excess = x * side.x + z * side.z - limit;
        const blend = 0.16;
        if (excess > -blend) {
          const offset = excess >= blend ? excess : (excess + blend) ** 2 / (4 * blend);
          x -= offset * side.x;
          z -= offset * side.z;
        }
      }
      p.push(x, surfaceHeight(t, u, v), z);
      const cervical = (1 - t) * (1 - t);
      const glaze = 0.988 + 0.012 * Math.sin(angle + type) ** 2;
      rgb.push(glaze, glaze * (1 - cervical * 0.09), glaze * (1 - cervical * 0.18));
    }
  }

  const last = (profile.length - 1) * n;
  const top = p.length / 3;
  p.push(canine ? -sign * 0.48 : 0, surfaceHeight(profile.at(-1)[0], 0, 0), incisor ? 0.59 : -0.10);
  rgb.push(1, 0.997, 0.994);
  const bottom = p.length / 3;
  p.push(0, 0, 0);
  rgb.push(0.99, 0.9, 0.82);
  for (let j = 0; j < n; j++) {
    const next = (j + 1) % n;
    ix.push(bottom, next, j, top, last + j, last + next);
    for (let a = 0; a < last; a += n) arcBridge(ix, a + j, a + next, a + n + next, a + n + j);
  }
  const mesh = new THREE.Mesh(arcGeometry(p, ix, rgb), material);
  mesh.name = `${lower ? (sign < 0 ? 4 : 3) : (sign < 0 ? 1 : 2)}${type + 1}-tooth`;
  mesh.position.copy(tooth.point);
  mesh.rotation.y = tooth.yaw;
  return mesh;
}

function arcGingivalCrest(layout, s) {
  const upperIndex = layout.findIndex(tooth => tooth.s >= s);
  const first = upperIndex < 0 ? layout.at(-1) : layout[Math.max(0, upperIndex - 1)];
  const last = upperIndex < 0 ? first : layout[upperIndex];
  const t = first === last ? 0 : THREE.MathUtils.smoothstep(s, first.s, last.s);
  const base = THREE.MathUtils.lerp(Math.abs(first.point.y), Math.abs(last.point.y), t) - 0.89;
  const near = Math.abs(first.s - s) < Math.abs(last.s - s) ? first : last;
  const phase = Math.min(1, Math.abs(near.s - s) / (near.w * 0.52));
  return { base, scallop: (1 - Math.cos(phase * Math.PI)) * 0.63 };
}

function arcGum(lower, layout) {
  const positions = [], indices = [], colors = [];
  const along = 152;
  const crownSide = lower ? -1 : 1;
  const segment = [
    [-0.72, 0.03], [-0.96, 0.13], [-1.00, 0.30], [-0.96, 0.66], [-0.93, 0.88],
    [-0.84, 0.97], [-0.70, 1], [-0.22, 1], [0.39, 1], [0.76, 1], [0.9, 0.97],
    [1.0, 0.85], [0.96, 0.56], [0.84, 0.24], [0.70, 0.07], [0.52, 0],
    [0.13, -0.025], [-0.32, -0.022],
  ];
  const end = Math.max(...layout.map(tooth => Math.abs(tooth.s) + tooth.w / 2)) + 4.0;
  for (let i = 0; i <= along; i++) {
    const s = (i / along * 2 - 1) * end;
    const { point, front } = arcFrame(s, lower);
    const a = Math.abs(s);
    const { base: crest, scallop } = arcGingivalCrest(layout, s);
    const frontR = THREE.MathUtils.lerp(4.65, 6.6, THREE.MathUtils.smoothstep(a, 9, 48));
    const backR = frontR * (lower ? 0.91 : 1.07);
    const endScale = Math.max(0.27, Math.sqrt(1 - THREE.MathUtils.smoothstep(a, end - 4.6, end + 0.3)));
    for (const [r, y] of segment) {
      const offset = r * (r >= 0 ? frontR : backR) * endScale;
      const tint = 1 - 0.06 * (1 - y) + 0.018 * Math.sin(0.29 * s + 2.0 * r) * Math.sin(Math.PI * y) ** 2;
      positions.push(
        point.x + front.x * offset,
        crownSide * (crest + (13.9 - crest) * y - scallop * (1 - y) ** 2),
        point.z + front.z * offset,
      );
      colors.push(tint, tint * (0.97 + 0.03 * y), tint * (0.97 + 0.03 * y));
    }
  }
  const n = segment.length;
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      arcBridge(indices, i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j);
    }
  }
  for (const isEnd of [false, true]) {
    const row = isEnd ? along * n : 0;
    const center = positions.length / 3;
    const frame = arcFrame(isEnd ? end : -end, lower);
    positions.push(frame.point.x, crownSide * 10.8, frame.point.z);
    colors.push(0.98, 0.98, 0.98);
    for (let j = 0; j < n; j++) {
      const next = (j + 1) % n;
      if (isEnd) indices.push(center, row + j, row + next);
      else indices.push(center, row + next, row + j);
    }
  }
  const material = new THREE.MeshPhysicalMaterial({
    name: 'Muted gingiva', color: '#C48A86', roughness: 0.5, metalness: 0,
    vertexColors: true, sheen: 0.12, sheenColor: '#DCADA4', sheenRoughness: 0.78,
  });
  const mesh = new THREE.Mesh(arcGeometry(positions, indices, colors), material);
  mesh.name = lower ? 'lower-gingiva' : 'upper-gingiva';
  return mesh;
}

function arcJaw(lower, before) {
  const group = arcNamedGroup(lower ? 'mandibular-arch' : 'maxillary-arch');
  const layout = arcToothLayout(lower, before);
  const material = arcEnamel(before);
  group.add(arcGum(lower, arcToothLayout(lower, false)));
  for (const tooth of layout) group.add(arcTooth(tooth, material));
  return { group, layout };
}

function makeArchBefore() {
  const group = arcNamedGroup('arch-before');
  group.add(arcJaw(false, true).group, arcJaw(true, true).group);
  return group;
}

function makeArchAfter() {
  const group = arcNamedGroup('arch-after');
  group.add(arcJaw(false, false).group, arcJaw(true, false).group);
  return group;
}

function arcVeneer(type, sign, material) {
  const w = [8.55, 6.65, 7.7][type];
  const h = [10.75, 9.15, 10.25][type];
  const rings = 11;
  const n = 48;
  const p = [], ix = [];

  function frontHeight(x, y) {
    const u = 2 * x / w, v = 2 * y / h;
    return 0.23 + 1.14 * (1 - u * u) + 0.63 * (1 - v * v) + 0.23 * v
      + (type === 2 ? 0.34 * Math.exp(-7 * (u + 0.16 * sign) ** 2) : 0.055 * Math.cos(Math.PI * 2.1 * u));
  }

  function sample(x, y, inner) {
    const z = frontHeight(x, y);
    if (!inner) return [x, y, z];
    const dzdx = (frontHeight(x + 0.01, y) - frontHeight(x - 0.01, y)) / 0.02;
    const dzdy = (frontHeight(x, y + 0.01) - frontHeight(x, y - 0.01)) / 0.02;
    const thickness = 0.5 / Math.hypot(1, dzdx, dzdy);
    return [x + thickness * dzdx, y + thickness * dzdy, z - thickness];
  }

  for (const inner of [false, true]) {
    p.push(...sample(0, 0, inner));
    for (let i = 1; i <= rings; i++) {
      const r = i / rings;
      for (let j = 0; j < n; j++) {
        const theta = j / n * 2 * Math.PI;
        const v = arcSignedPower(Math.sin(theta), type === 2 ? 0.85 : 0.58);
        const u = arcSignedPower(Math.cos(theta), type === 2 ? 0.78 : 0.64) * (0.91 - 0.09 * v);
        const x = w * r * u / 2 - (type === 2 ? sign * 0.51 * Math.max(0, -v) ** 2 * r : 0);
        const y = h * r * v / 2 + (type === 2 ? 0.91 * Math.abs(u) * Math.max(0, -v) * r : 0);
        p.push(...sample(x, y, inner));
      }
    }
  }
  const side = 1 + n * rings;
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    ix.push(0, 1 + j, 1 + k, side, side + 1 + k, side + 1 + j);
    for (let a = 1; a < 1 + (rings - 1) * n; a += n) {
      arcBridge(ix, a + j, a + n + j, a + n + k, a + k);
      arcBridge(ix, side + a + j, side + a + k, side + a + n + k, side + a + n + j);
    }
    const rim = 1 + (rings - 1) * n;
    arcBridge(ix, rim + j, side + rim + j, side + rim + k, rim + k);
  }
  const mesh = new THREE.Mesh(arcGeometry(p, ix), material);
  mesh.name = `${sign < 0 ? 1 : 2}${type + 1}-porcelain-veneer`;
  return mesh;
}

function makeVeneers() {
  const group = arcNamedGroup('veneers');
  const material = new THREE.MeshPhysicalMaterial({
    name: 'Ceramic veneer', color: '#F1ECE2', roughness: 0.15, metalness: 0,
    clearcoat: 0.8, clearcoatRoughness: 0.12, transmission: 0.35, thickness: 0.5,
    ior: 1.56, attenuationDistance: 6, attenuationColor: '#F1E4D3',
  });
  material.userData.browserTint = '#EEE8DC';
  for (const sign of [-1, 1]) {
    let spacing = -0.005;
    for (let type = 0; type < 3; type++) {
      const w = arcWidths[type];
      const s = sign * (spacing + w / 2);
      spacing += w + [0.086, 0.150, 0][type];
      const { point, tangent } = arcFrame(s);
      const mesh = arcVeneer(type, sign, material);
      mesh.position.set(point.x, [0, 0.58, 0.06][type], point.z - 16.2);
      mesh.rotation.y = Math.atan2(-tangent.z, tangent.x);
      group.add(mesh);
    }
  }
  return group;
}

function arcAligner(jaw) {
  const { group, layout } = jaw;
  group.updateMatrixWorld(true);
  const toothMeshes = group.children.slice(1);
  const steps = 188;
  const across = 32;
  const stride = across + 1;
  const end = Math.max(...layout.map(tooth => Math.abs(tooth.s) + tooth.w / 2)) + 2.10;
  const raw = [];
  const frames = [];
  const ray = new THREE.Raycaster();
  ray.far = 16;
  const origin = new THREE.Vector3();
  const castStart = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const castDirection = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);
  for (let i = 0; i <= steps; i++) {
    const s = (i / steps * 2 - 1) * end;
    const { point, front } = arcFrame(s);
    const nearest = layout.reduce((best, tooth) => Math.abs(tooth.s - s) < Math.abs(best.s - s) ? tooth : best);
    const candidates = toothMeshes.filter((_, j) => Math.abs(layout[j].s - s) < layout[j].w * 0.64 + 2.0);
    const terminal = THREE.MathUtils.smoothstep(Math.abs(s), end - 3.0, end + 0.1);
    const crest = arcGingivalCrest(layout, s);
    const y = crest.base - crest.scallop - 0.57;
    const depth = nearest.d * 0.48 + 0.14;
    origin.copy(point).setY(y);
    for (let j = 0; j <= across; j++) {
      const a = Math.PI * j / across;
      const c = Math.cos(a), sn = Math.sin(a);
      direction.copy(front).multiplyScalar(c).addScaledVector(down, sn);
      castStart.copy(origin).addScaledVector(direction, 14.5);
      castDirection.copy(direction).negate();
      ray.set(castStart, castDirection);
      const hits = ray.intersectObjects(candidates, false);
      const hit = hits.find(entry => entry.distance < 14.35);
      const d = THREE.MathUtils.lerp(depth, 1.6, terminal);
      const h = THREE.MathUtils.lerp(y - 0.54, 0.80, terminal);
      const nominal = ((Math.abs(c) / d) ** 3.0 + (sn / h) ** 3.0) ** (-1 / 3.0);
      const radius = Math.max(nominal, hit ? 14.5 - hit.distance + 0.35 : 0);
      raw.push(radius);
      frames.push([origin.clone(), direction.clone()]);
    }
  }

  // Bridge narrow interproximal grooves and retain the tooth surface envelope.
  const inner = [];
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= across; j++) {
      const offset = i * stride + j;
      let radius = raw[offset];
      for (let di = -3; di <= 3; di++) {
        for (let dj = -2; dj <= 2; dj++) {
          const t = i + di, u = j + dj;
          if (t >= 0 && t <= steps && u >= 0 && u <= across) {
            radius = Math.max(radius, raw[t * stride + u] - 0.31 * Math.hypot(di, 1.3 * dj));
          }
        }
      }
      const [center, normal] = frames[offset];
      inner.push(center.clone().addScaledVector(normal, radius));
    }
  }

  const vertices = [];
  const indices = [];
  const longitudinal = new THREE.Vector3();
  const transverse = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= across; j++) {
      const k = i * stride + j;
      const p = inner[k];
      longitudinal.subVectors(inner[Math.min(i + 2, steps) * stride + j], inner[Math.max(i - 2, 0) * stride + j]);
      transverse.subVectors(inner[i * stride + Math.min(j + 1, across)], inner[i * stride + Math.max(j - 1, 0)]);
      const normal = transverse.cross(longitudinal).normalize();
      const radial = frames[k][1];
      normal.lerp(radial, 0.33).normalize();
      vertices.push(p.x + normal.x * 0.75, p.y + normal.y * 0.75, p.z + normal.z * 0.75);
    }
  }
  for (const p of inner) vertices.push(p.x, p.y, p.z);
  const half = inner.length;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < across; j++) {
      const a = i * stride + j, b = a + 1, c = b + stride, d = a + stride;
      arcBridge(indices, a, b, c, d);
      arcBridge(indices, half + a, half + d, half + c, half + b);
    }
  }
  const boundary = [];
  for (let i = 0; i <= steps; i++) boundary.push(i * stride);
  for (let j = 1; j <= across; j++) boundary.push(steps * stride + j);
  for (let i = steps - 1; i >= 0; i--) boundary.push(i * stride + across);
  for (let j = across - 1; j >= 1; j--) boundary.push(j);
  for (let i = 0; i < boundary.length; i++) {
    const a = boundary[i], b = boundary[(i + 1) % boundary.length];
    arcBridge(indices, a, b, half + b, half + a);
  }
  const material = new THREE.MeshPhysicalMaterial({
    name: 'Clear medical polymer', color: '#FFFFFF', metalness: 0,
    transmission: 1, roughness: 0.08, ior: 1.5, thickness: 0.75,
    attenuationColor: '#DDE6EA', attenuationDistance: 7,
  });
  material.userData.browserTint = '#E4ECEE';
  const mesh = new THREE.Mesh(arcGeometry(vertices, indices), material);
  mesh.name = '0.75 mm thermoformed shell';
  return mesh;
}

function makeAligner() {
  const group = arcNamedGroup('aligner');
  group.add(arcAligner(arcJaw(false, false)));
  return group;
}

function makeAlignerOnArch() {
  const group = arcNamedGroup('aligner-on-arch');
  const upper = arcJaw(false, false);
  group.add(upper.group, arcAligner(upper));
  return group;
}


const factories = Object.freeze({
  'implant-fixture': makeFixture,
  'abutment': makeAbutment,
  'abutment-screw': makeScrew,
  'crown-molar': makeCrown,
  'bone-section': makeBone,
  'tooth-molar': makeTooth,
  'veneers': makeVeneers,
  'aligner': makeAligner,
  'aligner-on-arch': makeAlignerOnArch,
  'arch-before': makeArchBefore,
  'arch-after': makeArchAfter
});

/** Apply the two poses in assembly.json. Progress 0 = exploded, 1 = assembled. */
function applyAssembly(parts, data, progress) {
  const phases = {
    'bone-section': [0, 0.06], 'implant-fixture': [0.04, 0.36],
    abutment: [0.34, 0.54], 'abutment-screw': [0.54, 0.79], 'crown-molar': [0.79, 1]
  };
  for (const [id, detail] of Object.entries(data.parts)) {
    const object = parts[id];
    if (!object) continue;
    const [startTime, endTime] = phases[id] ?? [0, 1];
    const t = THREE.MathUtils.smoothstep(progress, startTime, endTime);
    const { exploded, assembled, screw } = detail;
    const from = new THREE.Vector3(...exploded.position);
    const to = new THREE.Vector3(...assembled.position);
    object.position.lerpVectors(from, to, t);
    object.scale.fromArray(exploded.scale).lerp(new THREE.Vector3(...assembled.scale), t);
    const start = new THREE.Quaternion().setFromEuler(new THREE.Euler(...exploded.rotation));
    const finish = new THREE.Quaternion().setFromEuler(new THREE.Euler(...assembled.rotation));
    object.quaternion.slerpQuaternions(start, finish, t);
    if (screw) object.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(...screw.axis).normalize(), (1 - t) * 2 * Math.PI * screw.turns
    ));
  }
}

function createImplantAssembly(data, { progress = 1, bone = true } = {}) {
  const group = new THREE.Group();
  group.name = 'implant-assembly';
  const parts = {};
  for (const id of Object.keys(data.parts)) {
    if (id === 'bone-section' && !bone) continue;
    const part = parts[id] = factories[id]();
    group.add(part);
  }
  applyAssembly(parts, data, progress);
  return group;
}


/** Neutral white rectangular studio sources in a linear HDR equirectangular map. */
const studioPresets = Object.freeze({
  dark: { background: 0x0f1114, ambient: 0.018, sources: [
    { direction: [-0.65, 0.75, 0.45], width: 0.62, height: 0.48, intensity: 9 },
    { direction: [0.82, 0.25, -0.52], width: 0.09, height: 0.95, intensity: 12 },
    { direction: [-0.35, -0.25, 0.9], width: 0.40, height: 0.55, intensity: 0.55 }
  ]},
  light: { background: 0xf4f2ee, ambient: 0.34, sources: [
    { direction: [-0.62, 0.70, 0.35], width: 0.78, height: 0.62, intensity: 6 },
    { direction: [0.76, 0.32, -0.48], width: 0.20, height: 0.85, intensity: 7 },
    { direction: [0.48, 0.25, 0.84], width: 0.75, height: 0.65, intensity: 2.1 },
    { direction: [-0.3, -0.65, 0.65], width: 0.60, height: 0.25, intensity: 0.7 }
  ]}
});

function createEnvironment(preset = 'light') {
  const settings = studioPresets[preset];
  if (!settings) throw new Error(`Unknown studio preset: ${preset}`);
  const width = 1024, height = 512;
  const pixels = new Float32Array(width * height * 4);
  const boxes = settings.sources.map(source => {
    const normal = new THREE.Vector3(...source.direction).normalize();
    let right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), normal).normalize();
    if (right.lengthSq() < 0.001) right.set(1, 0, 0);
    const up = new THREE.Vector3().crossVectors(normal, right).normalize();
    return { ...source, normal, right, up };
  });
  const direction = new THREE.Vector3();
  const edge = (x, radius) => {
    const t = THREE.MathUtils.clamp((radius - Math.abs(x)) / (radius * 0.10), 0, 1);
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < height; y++) {
    const theta = Math.PI * (y + 0.5) / height;
    for (let x = 0; x < width; x++) {
      const phi = 2 * Math.PI * ((x + 0.5) / width - 0.5);
      direction.set(-Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi));
      let value = settings.ambient;
      for (const b of boxes) {
        const depth = direction.dot(b.normal);
        if (depth <= 0) continue;
        const u = direction.dot(b.right) / depth;
        const v = direction.dot(b.up) / depth;
        value += b.intensity * edge(u, b.width) * edge(v, b.height);
      }
      const i = (y * width + x) * 4;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = value;
      pixels[i + 3] = 1;
    }
  }
  const texture = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

return { factories, applyAssembly, createEnvironment, assembly: {"units": "mm", "axis": "Y up, right-handed", "parts": {"bone-section": {"assembled": {"position": [0, 0, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "exploded": {"position": [0, 0, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}}, "implant-fixture": {"assembled": {"position": [0, 0, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "exploded": {"position": [0, 18.5, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "screw": {"axis": [0, 1, 0], "turns": 3}}, "abutment": {"assembled": {"position": [0, 0, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "exploded": {"position": [0, 26.15, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}}, "abutment-screw": {"assembled": {"position": [0, 2.6, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "exploded": {"position": [0, 46.55, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "screw": {"axis": [0, 1, 0], "turns": 4}}, "crown-molar": {"assembled": {"position": [0, 2, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "exploded": {"position": [0, 53.15, 0], "rotation": [0, 0, 0], "scale": [1, 1, 1]}}}} };
};
