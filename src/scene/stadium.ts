// 3D Stadium_Arena builder: pitch, goals with deformable nets, stands, roof canopies,
// floodlight towers, instanced crowd, perimeter LED boards, dugouts, rain particles.
import * as THREE from 'three';
import { SimConstants, TimeOfDay, WeatherCondition } from '../sim/contracts';
import {
  createAdBoardTexture,
  createNetTexture,
  createPitchTextures,
} from './textures';

export interface StadiumRig {
  group: THREE.Group;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  floodLights: THREE.PointLight[];
  floodEmissiveMats: THREE.MeshStandardMaterial[];
  crowdMesh: THREE.InstancedMesh;
  crowdBaseY: Float32Array;
  crowdCount: number;
  rainPoints: THREE.Points;
  netMeshes: { side: number; mesh: THREE.Mesh; basePositions: Float32Array }[];
  pitchMat: THREE.MeshStandardMaterial;
  adBoardTex: THREE.CanvasTexture;
  applyEnvironment: (scene: THREE.Scene, timeOfDay: TimeOfDay, weather: WeatherCondition, maxAniso: number) => void;
  update: (dt: number, elapsed: number, crowdExcitement: number, netHitSide: number, netHitStrength: number) => void;
  dispose: () => void;
}

export function buildStadium(maxAniso: number, initialTime: TimeOfDay, initialWeather: WeatherCondition): StadiumRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const isWet = initialWeather === WeatherCondition.LightRain || initialWeather === WeatherCondition.HeavyRain;
  let pitchTextures = createPitchTextures(maxAniso, isWet);

  // Outer surrounding stadium ground so horizon extends cleanly (no floating box in void)
  const surroundGeo = new THREE.PlaneGeometry(520, 520);
  const surroundMat = new THREE.MeshStandardMaterial({
    color: 0x161b20,
    roughness: 0.92,
    metalness: 0.04,
  });
  const surround = new THREE.Mesh(surroundGeo, surroundMat);
  surround.rotation.x = -Math.PI / 2;
  surround.position.y = -0.05;
  surround.receiveShadow = true;
  group.add(surround);
  disposables.push(surroundGeo, surroundMat);

  // Playing pitch + runoff apron (84m x 121m)
  const pitchW = SimConstants.PitchWidth + 16;
  const pitchL = SimConstants.PitchLength + 16;
  const pitchGeo = new THREE.PlaneGeometry(pitchW, pitchL);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTextures.map,
    roughnessMap: pitchTextures.roughnessMap,
    bumpMap: pitchTextures.bumpMap,
    bumpScale: 0.04,
    roughness: isWet ? 0.42 : 0.86,
    metalness: isWet ? 0.12 : 0.02,
  });
  const pitch = new THREE.Mesh(pitchGeo, pitchMat);
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0;
  pitch.receiveShadow = true;
  group.add(pitch);
  disposables.push(pitchGeo, pitchMat);

  // Perimeter LED ad boards around pitch edge
  const adBoardTex = createAdBoardTexture(maxAniso);
  const adMat = new THREE.MeshStandardMaterial({
    map: adBoardTex,
    emissiveMap: adBoardTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.45,
    roughness: 0.45,
    metalness: 0.1,
  });
  const adSideGeo = new THREE.BoxGeometry(0.4, 1.0, SimConstants.PitchLength + 10);
  const adEndGeo = new THREE.BoxGeometry(SimConstants.PitchWidth + 10, 1.0, 0.4);
  for (const sx of [-1, 1]) {
    const ad = new THREE.Mesh(adSideGeo, adMat);
    ad.position.set(sx * (SimConstants.HalfPitchWidth + 5.2), 0.5, 0);
    group.add(ad);
  }
  for (const sz of [-1, 1]) {
    const ad = new THREE.Mesh(adEndGeo, adMat);
    ad.position.set(0, 0.5, sz * (SimConstants.HalfPitchLength + 5.2));
    group.add(ad);
  }
  disposables.push(adBoardTex, adMat, adSideGeo, adEndGeo);

  // Goals at Z = -52.5 and Z = +52.5 aligned strictly to SimConstants
  const netTex = createNetTexture();
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
    metalness: 0.35,
  });
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
    roughness: 0.9,
    depthWrite: false,
  });
  const netMeshes: StadiumRig['netMeshes'] = [];

  for (const side of [-1, 1]) {
    const goalGroup = new THREE.Group();
    const gz = side * SimConstants.HalfPitchLength;
    const hw = SimConstants.GoalWidth * 0.5;
    const h = SimConstants.GoalHeight;
    const r = SimConstants.GoalPostRadius;
    const depth = SimConstants.GoalNetDepth;

    const postGeo = new THREE.CylinderGeometry(r, r, h, 14);
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(sx * hw, h * 0.5, gz);
      post.castShadow = true;
      goalGroup.add(post);
    }
    const barGeo = new THREE.CylinderGeometry(r, r, SimConstants.GoalWidth + r * 2, 14);
    const bar = new THREE.Mesh(barGeo, postMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, h, gz);
    bar.castShadow = true;
    goalGroup.add(bar);

    // Rear angled support stanchions
    const stanchionGeo = new THREE.CylinderGeometry(0.035, 0.035, h + 0.4, 8);
    for (const sx of [-1, 1]) {
      const st = new THREE.Mesh(stanchionGeo, postMat);
      st.position.set(sx * hw, h * 0.5, gz + side * depth * 0.95);
      st.rotation.x = side * 0.1;
      goalGroup.add(st);
    }
    const backBarGeo = new THREE.CylinderGeometry(0.035, 0.035, SimConstants.GoalWidth, 8);
    const backBar = new THREE.Mesh(backBarGeo, postMat);
    backBar.rotation.z = Math.PI / 2;
    backBar.position.set(0, h, gz + side * depth);
    goalGroup.add(backBar);

    // Subdivided back net for dynamic goal-ripple vertex deformation
    const backNetGeo = new THREE.PlaneGeometry(SimConstants.GoalWidth, h, 14, 7);
    const backNet = new THREE.Mesh(backNetGeo, netMat);
    backNet.position.set(0, h * 0.5, gz + side * depth);
    goalGroup.add(backNet);
    const basePositions = new Float32Array((backNetGeo.attributes.position as THREE.BufferAttribute).array);
    netMeshes.push({ side, mesh: backNet, basePositions });

    // Side & top nets
    const sideNetGeo = new THREE.PlaneGeometry(depth, h, 4, 4);
    for (const sx of [-1, 1]) {
      const sn = new THREE.Mesh(sideNetGeo, netMat);
      sn.rotation.y = Math.PI / 2;
      sn.position.set(sx * hw, h * 0.5, gz + side * depth * 0.5);
      goalGroup.add(sn);
    }
    const topNetGeo = new THREE.PlaneGeometry(SimConstants.GoalWidth, depth, 8, 4);
    const tn = new THREE.Mesh(topNetGeo, netMat);
    tn.rotation.x = Math.PI / 2;
    tn.position.set(0, h, gz + side * depth * 0.5);
    goalGroup.add(tn);

    group.add(goalGroup);
    disposables.push(postGeo, barGeo, stanchionGeo, backBarGeo, backNetGeo, sideNetGeo, topNetGeo);
  }
  disposables.push(netTex, postMat, netMat);

  // Corner flags
  const flagPoleGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6);
  const flagClothGeo = new THREE.BoxGeometry(0.45, 0.3, 0.02);
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pole = new THREE.Mesh(flagPoleGeo, postMat);
      pole.position.set(sx * SimConstants.HalfPitchWidth, 0.75, sz * SimConstants.HalfPitchLength);
      group.add(pole);
      const flag = new THREE.Mesh(flagClothGeo, flagMat);
      flag.position.set(sx * SimConstants.HalfPitchWidth + (sx > 0 ? -0.22 : 0.22), 1.32, sz * SimConstants.HalfPitchLength);
      group.add(flag);
    }
  }
  disposables.push(flagPoleGeo, flagClothGeo, flagMat);

  // Team dugouts along west touchline
  const dugoutRoofMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.2,
    metalness: 0.4,
    transparent: true,
    opacity: 0.78,
  });
  const dugoutGeo = new THREE.BoxGeometry(1.8, 2.2, 6.2);
  for (const dz of [-10, 10]) {
    const dg = new THREE.Mesh(dugoutGeo, dugoutRoofMat);
    dg.position.set(-SimConstants.HalfPitchWidth - 4.0, 1.1, dz);
    dg.castShadow = true;
    group.add(dg);
  }
  disposables.push(dugoutRoofMat, dugoutGeo);

  // --- GRANDSTANDS & ROOF CANOPY ---
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x262c36,
    roughness: 0.88,
    metalness: 0.06,
  });
  const seatTierMat = new THREE.MeshStandardMaterial({
    color: 0x1b2432,
    roughness: 0.78,
    metalness: 0.08,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x3b4454,
    roughness: 0.42,
    metalness: 0.58,
  });
  const glassFacadeMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.18,
    metalness: 0.65,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.08,
  });

  const standConfigs = [
    // East & West touchline grandstands
    { x: SimConstants.HalfPitchWidth + 19, z: 0, rotY: -Math.PI / 2, len: 122 },
    { x: -(SimConstants.HalfPitchWidth + 19), z: 0, rotY: Math.PI / 2, len: 122 },
    // North & South behind-goal stands
    { x: 0, z: SimConstants.HalfPitchLength + 19, rotY: Math.PI, len: 86 },
    { x: 0, z: -(SimConstants.HalfPitchLength + 19), rotY: 0, len: 86 },
  ];

  // Instanced crowd positions collected as we build seating tiers
  const crowdMatrices: THREE.Matrix4[] = [];
  const crowdColors: THREE.Color[] = [];
  const tempMat4 = new THREE.Matrix4();
  const tempColor = new THREE.Color();
  const teamPalette = [0xc81e2d, 0x1d4ed8, 0xf8fafc, 0x0f172a, 0x94a3b8, 0xf59e0b, 0x334155, 0x475569];

  standConfigs.forEach((cfg, standIdx) => {
    const sg = new THREE.Group();
    sg.position.set(cfg.x, 0, cfg.z);
    sg.rotation.y = cfg.rotY;

    // 7 stepped concrete seating tiers
    for (let tier = 0; tier < 7; tier++) {
      const y = 1.6 + tier * 2.15;
      const zOff = 12 - tier * 3.1;
      const stepGeo = new THREE.BoxGeometry(cfg.len, 2.0, 3.2);
      const step = new THREE.Mesh(stepGeo, tier % 2 === 0 ? seatTierMat : concreteMat);
      step.position.set(0, y, zOff);
      step.receiveShadow = true;
      sg.add(step);
      disposables.push(stepGeo);

      // Populate spectators on each tier
      const numSeats = Math.floor(cfg.len / 1.55);
      for (let s = 0; s < numSeats; s++) {
        // Leave occasional realistic empty seats
        const hash = Math.sin((standIdx * 911 + tier * 313 + s * 71)) * 43758.5453;
        const frac = hash - Math.floor(hash);
        if (frac < 0.14) continue;
        const lx = -cfg.len * 0.48 + s * 1.55 + (frac - 0.5) * 0.35;
        const ly = y + 1.35;
        const lz = zOff + 0.5;
        const worldPos = new THREE.Vector3(lx, ly, lz).applyMatrix4(
          new THREE.Matrix4().compose(sg.position, new THREE.Quaternion().setFromEuler(sg.rotation), new THREE.Vector3(1, 1, 1))
        );
        tempMat4.makeTranslation(worldPos.x, worldPos.y, worldPos.z);
        crowdMatrices.push(tempMat4.clone());
        // Home supporters bias on south/west, away bias on north
        const pick =
          standIdx === 2 && frac > 0.35
            ? 0x1d4ed8
            : standIdx === 3 && frac > 0.35
              ? 0xc81e2d
              : teamPalette[Math.floor(frac * teamPalette.length)];
        tempColor.setHex(pick);
        crowdColors.push(tempColor.clone());
      }
    }

    // Back wall & hospitality glass ribbon
    const backWallGeo = new THREE.BoxGeometry(cfg.len + 2, 18, 2);
    const backWall = new THREE.Mesh(backWallGeo, concreteMat);
    backWall.position.set(0, 9, -9.5);
    sg.add(backWall);

    const ribbonGeo = new THREE.BoxGeometry(cfg.len, 1.4, 0.35);
    const ribbon = new THREE.Mesh(ribbonGeo, glassFacadeMat);
    ribbon.position.set(0, 12.2, 4.2);
    sg.add(ribbon);

    // Cantilevered steel roof canopy
    const roofGeo = new THREE.BoxGeometry(cfg.len + 4, 0.7, 22);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(0, 18.8, 0.5);
    roof.rotation.x = 0.08;
    roof.castShadow = true;
    sg.add(roof);

    // Structural roof truss pillars
    const pillarGeo = new THREE.BoxGeometry(1.1, 19, 1.1);
    const pillarCount = Math.max(4, Math.floor(cfg.len / 24));
    for (let p = 0; p <= pillarCount; p++) {
      const px = -cfg.len * 0.48 + (p / pillarCount) * cfg.len * 0.96;
      const pil = new THREE.Mesh(pillarGeo, roofMat);
      pil.position.set(px, 9.5, -8.5);
      sg.add(pil);
    }

    group.add(sg);
    disposables.push(backWallGeo, ribbonGeo, roofGeo, pillarGeo);
  });
  disposables.push(concreteMat, seatTierMat, roofMat, glassFacadeMat);

  // Instanced crowd mesh (low-poly stylized fan silhouettes)
  const crowdCount = crowdMatrices.length;
  const fanGeo = new THREE.BoxGeometry(0.65, 1.05, 0.42);
  const fanMat = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    metalness: 0.02,
  });
  const crowdMesh = new THREE.InstancedMesh(fanGeo, fanMat, crowdCount);
  const crowdBaseY = new Float32Array(crowdCount);
  const tmpPos = new THREE.Vector3();
  for (let i = 0; i < crowdCount; i++) {
    crowdMesh.setMatrixAt(i, crowdMatrices[i]);
    crowdMesh.setColorAt(i, crowdColors[i]);
    tmpPos.setFromMatrixPosition(crowdMatrices[i]);
    crowdBaseY[i] = tmpPos.y;
  }
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  group.add(crowdMesh);
  disposables.push(fanGeo, fanMat);

  // Four corner floodlight towers with emissive LED lamp arrays
  const floodLights: THREE.PointLight[] = [];
  const floodEmissiveMats: THREE.MeshStandardMaterial[] = [];
  const towerPoleGeo = new THREE.CylinderGeometry(0.55, 1.05, 32, 10);
  const lampPanelGeo = new THREE.BoxGeometry(9.5, 4.2, 0.8);
  const corners = [
    [-SimConstants.HalfPitchWidth - 16, -SimConstants.HalfPitchLength - 16],
    [SimConstants.HalfPitchWidth + 16, -SimConstants.HalfPitchLength - 16],
    [-SimConstants.HalfPitchWidth - 16, SimConstants.HalfPitchLength + 16],
    [SimConstants.HalfPitchWidth + 16, SimConstants.HalfPitchLength + 16],
  ];
  corners.forEach(([cx, cz]) => {
    const tower = new THREE.Group();
    tower.position.set(cx, 0, cz);
    const pole = new THREE.Mesh(towerPoleGeo, roofMat);
    pole.position.y = 16;
    tower.add(pole);

    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff8e7,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const head = new THREE.Mesh(lampPanelGeo, lampMat);
    head.position.y = 32;
    head.lookAt(0, 0, 0);
    tower.add(head);
    floodEmissiveMats.push(lampMat);

    const pt = new THREE.PointLight(0xfff5dc, 1200, 140, 1.8);
    pt.position.set(cx * 0.86, 28, cz * 0.86);
    group.add(pt);
    floodLights.push(pt);

    group.add(tower);
    disposables.push(lampMat);
  });
  disposables.push(towerPoleGeo, lampPanelGeo);

  // Rain streaks particle system
  const rainCount = 2400;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 110;
    rainPos[i * 3 + 1] = Math.random() * 34;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 130;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xcbd5e1,
    size: 0.22,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = isWet;
  group.add(rainPoints);
  disposables.push(rainGeo, rainMat);

  // Primary lighting rig: warm key sun + cool hemisphere fill + rim backlight
  const hemiLight = new THREE.HemisphereLight(0xbdd7ff, 0x2f5a2c, 0.9);
  group.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
  sunLight.position.set(42, 62, 34);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 180;
  sunLight.shadow.camera.left = -60;
  sunLight.shadow.camera.right = 60;
  sunLight.shadow.camera.top = 70;
  sunLight.shadow.camera.bottom = -70;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  group.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x8ec5ff, 0.75);
  rimLight.position.set(-45, 36, -42);
  group.add(rimLight);

  let currentWetState = isWet;
  let currentWeather: WeatherCondition = initialWeather;

  function applyEnvironment(scene: THREE.Scene, timeOfDay: TimeOfDay, weather: WeatherCondition, aniso: number): void {
    currentWeather = weather;
    const raining = weather === WeatherCondition.LightRain || weather === WeatherCondition.HeavyRain;
    rainPoints.visible = raining;
    rainMat.opacity = weather === WeatherCondition.HeavyRain ? 0.72 : 0.42;

    if (raining !== currentWetState) {
      currentWetState = raining;
      pitchTextures.map.dispose();
      pitchTextures.roughnessMap.dispose();
      pitchTextures.bumpMap.dispose();
      pitchTextures = createPitchTextures(aniso, raining);
      pitchMat.map = pitchTextures.map;
      pitchMat.roughnessMap = pitchTextures.roughnessMap;
      pitchMat.bumpMap = pitchTextures.bumpMap;
      pitchMat.roughness = raining ? 0.38 : 0.86;
      pitchMat.metalness = raining ? 0.14 : 0.02;
      pitchMat.needsUpdate = true;
    }

    if (timeOfDay === TimeOfDay.Day) {
      const sky = raining ? 0x5c6d7e : 0x7cb0e0;
      scene.background = new THREE.Color(sky);
      scene.fog = new THREE.FogExp2(sky, raining ? 0.0068 : 0.0032);
      sunLight.color.setHex(raining ? 0xdbe4ee : 0xfff5e0);
      sunLight.intensity = raining ? 1.35 : 2.3;
      sunLight.position.set(42, 68, 30);
      hemiLight.color.setHex(raining ? 0x9fb2c6 : 0xc8e1ff);
      hemiLight.groundColor.setHex(0x2d592b);
      hemiLight.intensity = raining ? 0.85 : 1.0;
      rimLight.intensity = 0.6;
      floodLights.forEach((pt) => (pt.intensity = raining ? 450 : 0));
      floodEmissiveMats.forEach((m) => (m.emissiveIntensity = raining ? 0.9 : 0.15));
    } else if (timeOfDay === TimeOfDay.Dusk) {
      const sky = 0x26344a;
      scene.background = new THREE.Color(sky);
      scene.fog = new THREE.FogExp2(0x2f3b4f, 0.0044);
      sunLight.color.setHex(0xffbe88);
      sunLight.intensity = raining ? 1.15 : 1.85;
      sunLight.position.set(58, 24, 38);
      hemiLight.color.setHex(0x7ca2d6);
      hemiLight.groundColor.setHex(0x1f3d20);
      hemiLight.intensity = 0.72;
      rimLight.color.setHex(0x6da4ff);
      rimLight.intensity = 0.85;
      floodLights.forEach((pt) => (pt.intensity = 1400));
      floodEmissiveMats.forEach((m) => (m.emissiveIntensity = 1.9));
    } else {
      // Night match under stadium floodlights!
      const sky = 0x0b1220;
      scene.background = new THREE.Color(sky);
      scene.fog = new THREE.FogExp2(0x0b1220, 0.0052);
      sunLight.color.setHex(0xdceaff);
      sunLight.intensity = 1.3;
      sunLight.position.set(36, 54, 32);
      hemiLight.color.setHex(0x6a8ab8);
      hemiLight.groundColor.setHex(0x18331a);
      hemiLight.intensity = 0.65;
      rimLight.color.setHex(0xffffff);
      rimLight.intensity = 0.95;
      floodLights.forEach((pt) => (pt.intensity = 2400));
      floodEmissiveMats.forEach((m) => (m.emissiveIntensity = 2.6));
    }
  }

  const dummyMatrix = new THREE.Matrix4();
  const tmpPosVec = new THREE.Vector3();

  function update(dt: number, elapsed: number, crowdExcitement: number, netHitSide: number, netHitStrength: number): void {
    // Subtle scrolling LED perimeter ad boards
    adBoardTex.offset.x = (elapsed * 0.03) % 1;

    // Animated crowd bounce during goals / near-misses (sample stride for speed)
    if (crowdExcitement > 0.05) {
      const waveAmp = 0.1 + crowdExcitement * 0.48;
      for (let i = 0; i < crowdCount; i += 3) {
        crowdMesh.getMatrixAt(i, dummyMatrix);
        tmpPosVec.setFromMatrixPosition(dummyMatrix);
        tmpPosVec.y = crowdBaseY[i] + Math.max(0, Math.sin(elapsed * 8 + i * 0.7)) * waveAmp;
        dummyMatrix.setPosition(tmpPosVec);
        crowdMesh.setMatrixAt(i, dummyMatrix);
      }
      crowdMesh.instanceMatrix.needsUpdate = true;
    }

    // Rain falling animation
    if (rainPoints.visible) {
      const posAttr = rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const fallSpeed = currentWeather === WeatherCondition.HeavyRain ? 34 : 24;
      for (let i = 0; i < rainCount; i++) {
        let y = arr[i * 3 + 1] - fallSpeed * dt;
        if (y < 0) y += 34;
        arr[i * 3 + 1] = y;
      }
      posAttr.needsUpdate = true;
    }

    // Net ripple displacement after a goal strike
    for (const n of netMeshes) {
      const attr = n.mesh.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const active = netHitSide === n.side && netHitStrength > 0.01;
      for (let i = 0; i < arr.length; i += 3) {
        const bx = n.basePositions[i];
        const by = n.basePositions[i + 1];
        const bz = n.basePositions[i + 2];
        if (active) {
          const centerFalloff = Math.max(0, 1 - Math.hypot(bx / 3.8, by / 1.4));
          arr[i + 2] = bz + n.side * netHitStrength * 0.75 * centerFalloff * Math.cos(elapsed * 18 + bx * 2.5);
        } else {
          arr[i + 2] = bz;
        }
      }
      attr.needsUpdate = true;
    }
  }

  function dispose(): void {
    pitchTextures.map.dispose();
    pitchTextures.roughnessMap.dispose();
    pitchTextures.bumpMap.dispose();
    disposables.forEach((d) => d.dispose());
  }

  return {
    group,
    sunLight,
    hemiLight,
    rimLight,
    floodLights,
    floodEmissiveMats,
    crowdMesh,
    crowdBaseY,
    crowdCount,
    rainPoints,
    netMeshes,
    pitchMat,
    adBoardTex,
    applyEnvironment,
    update,
    dispose,
  };
}
