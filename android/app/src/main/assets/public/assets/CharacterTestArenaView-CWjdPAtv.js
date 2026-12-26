import { D as RotateCcw, F as require_react, I as __toESM, M as createLucideIcon, P as require_jsx_runtime, b as pushAppNotification, j as ArrowRight } from "./index-Lx786udi.js";
import { A as HemisphereLight, C as EdgesGeometry, D as FogExp2, E as Float32BufferAttribute, F as LineBasicMaterial, G as MeshPhysicalMaterial, I as LineSegments, K as MeshStandardMaterial, P as LatheGeometry, Q as PerspectiveCamera, S as DirectionalLight, St as UserCog, T as ExtrudeGeometry, U as Mesh, V as MathUtils, W as MeshBasicMaterial, Z as OctahedronGeometry, a as loadCharacterModel, b as CylinderGeometry, bt as Vector2, c as CharacterAnimator, ct as RingGeometry, d as BufferAttribute, dt as Shape, et as PlaneGeometry, f as BufferGeometry, ft as SphereGeometry, g as Color, ht as SpriteMaterial, it as Quaternion, k as Group, lt as SRGBColorSpace, m as CircleGeometry, mt as Sprite, n as disposeObject3D, nt as PointsMaterial, p as CanvasTexture, r as scheduleAfterDraw, s as ANIM_LABELS, st as RepeatWrapping, t as createStudioRenderer, tt as Points, u as BoxGeometry, ut as Scene, v as ConeGeometry, w as Euler, xt as Vector3, yt as TorusGeometry } from "./rendererUtils-TOROeSdl.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Eye = createLucideIcon("eye", [["path", {
	d: "M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0",
	key: "1nclc0"
}], ["circle", {
	cx: "12",
	cy: "12",
	r: "3",
	key: "1v7zrd"
}]]);
// src/engine/characterTestArena.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
function createOpenGridTexture(maxAnisotropy) {
	const canvas = document.createElement("canvas");
	canvas.width = 512;
	canvas.height = 512;
	const ctx = canvas.getContext("2d");
	if (ctx) {
		ctx.fillStyle = "#0e1424";
		ctx.fillRect(0, 0, 512, 512);
		ctx.fillStyle = "#121a2e";
		ctx.fillRect(0, 0, 256, 256);
		ctx.fillRect(256, 256, 256, 256);
		ctx.strokeStyle = "rgba(212, 175, 55, 0.16)";
		ctx.lineWidth = 2;
		ctx.strokeRect(1, 1, 510, 510);
		ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
		ctx.lineWidth = 1;
		for (let i = 128; i < 512; i += 128) {
			ctx.beginPath();
			ctx.moveTo(i, 0);
			ctx.lineTo(i, 512);
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(0, i);
			ctx.lineTo(512, i);
			ctx.stroke();
		}
	}
	const tex = new CanvasTexture(canvas);
	tex.colorSpace = SRGBColorSpace;
	tex.wrapS = RepeatWrapping;
	tex.wrapT = RepeatWrapping;
	tex.repeat.set(90, 90);
	tex.anisotropy = maxAnisotropy;
	return tex;
}
function createWaterTexture() {
	const canvas = document.createElement("canvas");
	canvas.width = 256;
	canvas.height = 256;
	const ctx = canvas.getContext("2d");
	if (ctx) {
		ctx.fillStyle = "#0ea5c6";
		ctx.fillRect(0, 0, 256, 256);
		for (let i = 0; i < 28; i++) {
			ctx.strokeStyle = `rgba(186, 230, 253, ${.12 + i % 4 * .05})`;
			ctx.lineWidth = 2 + i % 3;
			ctx.beginPath();
			const cx = i * 53 % 256;
			const cy = i * 91 % 256;
			ctx.ellipse(cx, cy, 18 + i % 5 * 9, 8 + i % 3 * 5, i % 6 * .3, 0, Math.PI * 2);
			ctx.stroke();
		}
	}
	const tex = new CanvasTexture(canvas);
	tex.colorSpace = SRGBColorSpace;
	tex.wrapS = RepeatWrapping;
	tex.wrapT = RepeatWrapping;
	tex.repeat.set(2.5, 2);
	return tex;
}
/**
* Builds an enriched open 3D movement & interaction test arena supporting all 24 Hunter movements:
* stairs, elevated platform, ramp, escalating jump blocks, slalom beacons, climbable wall with ledge,
* swimming pool with diving board, interactive chair lounge, hinged doorway, glowing loot chest,
* and a drivable multi-part stylized sports coupe.
*/
function buildOpenTestArena(scene, renderer, isSoftwareGl) {
	const arenaGroup = new Group();
	const maxAniso = renderer.capabilities.getMaxAnisotropy();
	const colliders = [];
	const horizonHex = "#14223a";
	scene.background = new Color(horizonHex);
	scene.fog = new FogExp2(horizonHex, .0072);
	const skyCanvas = document.createElement("canvas");
	skyCanvas.width = 4;
	skyCanvas.height = 256;
	const sCtx = skyCanvas.getContext("2d");
	if (sCtx) {
		const grad = sCtx.createLinearGradient(0, 0, 0, 256);
		grad.addColorStop(0, "#070d1f");
		grad.addColorStop(.32, "#0d1b38");
		grad.addColorStop(.48, "#1a3254");
		grad.addColorStop(.54, "#2c3d59");
		grad.addColorStop(.59, "#18243c");
		grad.addColorStop(1, "#0a101e");
		sCtx.fillStyle = grad;
		sCtx.fillRect(0, 0, 4, 256);
	}
	const skyTex = new CanvasTexture(skyCanvas);
	skyTex.colorSpace = SRGBColorSpace;
	const skyDome = new Mesh(new SphereGeometry(180, 28, 18), new MeshBasicMaterial({
		map: skyTex,
		side: 1,
		fog: false,
		depthWrite: false
	}));
	arenaGroup.add(skyDome);
	const starCount = 120;
	const starPos = /* @__PURE__ */ new Float32Array(360);
	for (let i = 0; i < starCount; i++) {
		const theta = i * 2.39996 % (Math.PI * 2);
		const phi = .08 + i * .618 % .42 * Math.PI * .85;
		const r = 158;
		starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
		starPos[i * 3 + 1] = Math.cos(phi) * r + 6;
		starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
	}
	const starGeo = new BufferGeometry();
	starGeo.setAttribute("position", new BufferAttribute(starPos, 3));
	const stars = new Points(starGeo, new PointsMaterial({
		color: "#e0f2fe",
		size: .75,
		sizeAttenuation: true,
		fog: false,
		transparent: true,
		opacity: .72
	}));
	arenaGroup.add(stars);
	const hemi = new HemisphereLight("#a8c8ff", "#161c2b", 1.05);
	arenaGroup.add(hemi);
	const keyLight = new DirectionalLight("#fff2d6", 2.05);
	keyLight.position.set(16, 26, 14);
	keyLight.castShadow = !isSoftwareGl;
	keyLight.shadow.mapSize.set(1024, 1024);
	const d = 22;
	keyLight.shadow.camera.left = -22;
	keyLight.shadow.camera.right = d;
	keyLight.shadow.camera.top = d;
	keyLight.shadow.camera.bottom = -22;
	keyLight.shadow.camera.near = 1;
	keyLight.shadow.camera.far = 75;
	keyLight.shadow.bias = -5e-4;
	keyLight.shadow.normalBias = .02;
	arenaGroup.add(keyLight);
	arenaGroup.add(keyLight.target);
	const rimLight = new DirectionalLight("#60b4ff", .72);
	rimLight.position.set(-18, 14, -20);
	arenaGroup.add(rimLight);
	const floorMat = new MeshStandardMaterial({
		map: createOpenGridTexture(maxAniso),
		roughness: .84,
		metalness: .08
	});
	const blockMat = new MeshStandardMaterial({
		color: "#1b263f",
		roughness: .65,
		metalness: .22
	});
	const trimMat = new MeshStandardMaterial({
		color: "#d4af37",
		roughness: .34,
		metalness: .74
	});
	const darkMetalMat = new MeshStandardMaterial({
		color: "#0f172a",
		roughness: .38,
		metalness: .72
	});
	const woodMat = new MeshStandardMaterial({
		color: "#5c3d28",
		roughness: .78,
		metalness: .04
	});
	const accentMat = new MeshStandardMaterial({
		color: "#08eaa0",
		emissive: "#059669",
		emissiveIntensity: .42,
		roughness: .32
	});
	const cyanGlowMat = new MeshStandardMaterial({
		color: "#38bdf8",
		emissive: "#0284c7",
		emissiveIntensity: .68,
		roughness: .2,
		metalness: .3
	});
	const floor = new Mesh(new PlaneGeometry(280, 280), floorMat);
	floor.rotation.x = -Math.PI / 2;
	floor.receiveShadow = true;
	arenaGroup.add(floor);
	const originRing = new Mesh(new RingGeometry(1.75, 1.85, 48), new MeshBasicMaterial({
		color: "#d4af37",
		transparent: true,
		opacity: .48,
		side: 2
	}));
	originRing.rotation.x = -Math.PI / 2;
	originRing.position.y = .01;
	arenaGroup.add(originRing);
	const addBlock = (cx, cz, w, depth, h, trimTop = true, tag) => {
		const mesh = new Mesh(new BoxGeometry(w, h, depth), blockMat);
		mesh.position.set(cx, h * .5, cz);
		mesh.castShadow = !isSoftwareGl;
		mesh.receiveShadow = true;
		arenaGroup.add(mesh);
		if (trimTop) {
			const strip = new Mesh(new BoxGeometry(w + .04, .045, depth + .04), trimMat);
			strip.position.set(cx, h - .025, cz);
			arenaGroup.add(strip);
		}
		const col = {
			kind: "box",
			minX: cx - w * .5,
			maxX: cx + w * .5,
			minZ: cz - depth * .5,
			maxZ: cz + depth * .5,
			topY: h,
			tag
		};
		colliders.push(col);
		return col;
	};
	const platX = -7.5;
	const platZ = -8.5;
	addBlock(platX, platZ, 5.2, 4.4, 1.2);
	const stepCount = 5;
	const stepH = 1.2 / stepCount;
	const stepD = .6;
	for (let i = 0; i < stepCount; i++) {
		const h = (i + 1) * stepH;
		addBlock(platX, -6.3 + (stepCount - i - .5) * stepD, 3, stepD, h, false);
	}
	const rampW = 3.8;
	const rampD = 2.6;
	const rampH = 1.2;
	const rampCx = -3.0000000000000004;
	const rampShape = new Shape();
	rampShape.moveTo(0, 0);
	rampShape.lineTo(rampW, 0);
	rampShape.lineTo(0, rampH);
	rampShape.closePath();
	const rampGeo = new ExtrudeGeometry(rampShape, {
		depth: rampD,
		bevelEnabled: false
	});
	rampGeo.translate(-1.9, 0, -1.3);
	const rampMesh = new Mesh(rampGeo, blockMat);
	rampMesh.position.set(rampCx, 0, platZ);
	rampMesh.castShadow = !isSoftwareGl;
	rampMesh.receiveShadow = true;
	arenaGroup.add(rampMesh);
	colliders.push({
		kind: "ramp",
		minX: rampCx - rampW * .5,
		maxX: -1.1000000000000005,
		minZ: platZ - rampD * .5,
		maxZ: -7.2,
		axis: "x",
		dir: -1,
		topY: rampH
	});
	addBlock(6.2, -5.2, 2.2, 2.2, .45);
	addBlock(9.2, -5.2, 2.2, 2.2, .85);
	addBlock(12.2, -5.2, 2.4, 2.4, 1.25);
	[
		[-4.8, 11.2],
		[-.5, 13],
		[4.2, 11.5]
	].forEach(([bx, bz], idx) => {
		const colH = 1.6;
		const cyl = new Mesh(new CylinderGeometry(.28, .34, colH, 16), blockMat);
		cyl.position.set(bx, colH * .5, bz);
		cyl.castShadow = !isSoftwareGl;
		cyl.receiveShadow = true;
		arenaGroup.add(cyl);
		const ring = new Mesh(new TorusGeometry(.32, .04, 8, 24), idx % 2 === 0 ? accentMat : trimMat);
		ring.rotation.x = Math.PI / 2;
		ring.position.set(bx, 1.62, bz);
		arenaGroup.add(ring);
		colliders.push({
			kind: "box",
			minX: bx - .32,
			maxX: bx + .32,
			minZ: bz - .32,
			maxZ: bz + .32,
			topY: colH
		});
	});
	const wallCx = -12.6;
	const wallCz = -.2;
	const wallW = 2.6;
	const wallD = 5;
	const wallH = 4.2;
	addBlock(wallCx, wallCz, wallW, wallD, wallH, true, "wall");
	const wallFaceX = -11.299999999999999;
	const holdColors = [
		trimMat,
		accentMat,
		cyanGlowMat
	];
	for (let row = 0; row < 7; row++) for (let col = -1; col <= 1; col++) {
		const hy = .55 + row * .52;
		const hz = wallCz + col * 1.15 + (row % 2 === 0 ? .25 : -.25);
		const hold = new Mesh(new BoxGeometry(.14, .14, .42), holdColors[(row + col + 3) % holdColors.length]);
		hold.position.set(-11.239999999999998, hy, hz);
		arenaGroup.add(hold);
	}
	const climbWalls = [{
		faceX: wallFaceX,
		minZ: wallCz - wallD * .46,
		maxZ: 2.1,
		minY: 0,
		topY: wallH,
		normalX: 1,
		normalZ: 0,
		ledgeX: -12.149999999999999
	}];
	const poolCx = 12.2;
	const poolCz = 4.6;
	const poolW = 7.6;
	const poolD = 6.2;
	const waterSurfaceY = .28;
	const poolFloorY = -1.15;
	const rimH = .36;
	const rimT = .42;
	const rimTopMat = new MeshStandardMaterial({
		color: "#22314f",
		roughness: .52,
		metalness: .18
	});
	const addRimPiece = (cx, cz, w, depth) => {
		const m = new Mesh(new BoxGeometry(w, rimH, depth), rimTopMat);
		m.position.set(cx, rimH * .5, cz);
		m.receiveShadow = true;
		arenaGroup.add(m);
		const t = new Mesh(new BoxGeometry(w + .02, .04, depth + .02), trimMat);
		t.position.set(cx, .33999999999999997, cz);
		arenaGroup.add(t);
		colliders.push({
			kind: "box",
			minX: cx - w * .5,
			maxX: cx + w * .5,
			minZ: cz - depth * .5,
			maxZ: cz + depth * .5,
			topY: rimH,
			tag: "deck"
		});
	};
	addRimPiece(poolCx, poolCz - poolD * .5 - rimT * .5, 8.44, rimT);
	addRimPiece(poolCx, 7.909999999999999, 8.44, rimT);
	addRimPiece(poolCx - poolW * .5 - rimT * .5, poolCz, rimT, poolD);
	addRimPiece(16.21, poolCz, rimT, poolD);
	const linerMat = new MeshStandardMaterial({
		color: "#0b4a6f",
		roughness: .38,
		metalness: .12
	});
	const liner = new Mesh(new PlaneGeometry(poolW, poolD), linerMat);
	liner.rotation.x = -Math.PI / 2;
	liner.position.set(poolCx, -1.13, poolCz);
	arenaGroup.add(liner);
	const basinWallH = 1.5099999999999998;
	const basinWallY = -.395;
	const poolWallN = new Mesh(new PlaneGeometry(poolW, basinWallH), linerMat);
	poolWallN.position.set(poolCx, basinWallY, poolCz - poolD * .5);
	const poolWallS = new Mesh(new PlaneGeometry(poolW, basinWallH), linerMat);
	poolWallS.rotation.y = Math.PI;
	poolWallS.position.set(poolCx, basinWallY, 7.699999999999999);
	const poolWallW = new Mesh(new PlaneGeometry(poolD, basinWallH), linerMat);
	poolWallW.rotation.y = Math.PI / 2;
	poolWallW.position.set(poolCx - poolW * .5, basinWallY, poolCz);
	const poolWallE = new Mesh(new PlaneGeometry(poolD, basinWallH), linerMat);
	poolWallE.rotation.y = -Math.PI / 2;
	poolWallE.position.set(16, basinWallY, poolCz);
	arenaGroup.add(poolWallN, poolWallS, poolWallW, poolWallE);
	const waterTex = createWaterTexture();
	const waterMat = new MeshPhysicalMaterial({
		map: waterTex,
		color: "#22d3ee",
		transparent: true,
		opacity: .58,
		roughness: .14,
		metalness: .05,
		side: 2,
		depthWrite: false
	});
	const waterPlane = new Mesh(new PlaneGeometry(poolW, poolD, 16, 16), waterMat);
	waterPlane.rotation.x = -Math.PI / 2;
	waterPlane.position.set(poolCx, waterSurfaceY, poolCz);
	arenaGroup.add(waterPlane);
	const boardW = 1.9;
	const boardD = 1.5;
	const boardH = 1.95;
	const boardCx = 17.05;
	addBlock(boardCx, poolCz, boardW, boardD, boardH, true, "diving_board");
	const plank = new Mesh(new BoxGeometry(2.3, .1, .9), new MeshStandardMaterial({
		color: "#e2e8f0",
		roughness: .42,
		metalness: .15
	}));
	plank.position.set(boardCx - boardW * .5 - .85, 2, poolCz);
	plank.castShadow = !isSoftwareGl;
	arenaGroup.add(plank);
	const dSteps = 6;
	for (let i = 0; i < dSteps; i++) {
		const sh = (i + 1) / dSteps * boardH;
		addBlock(boardCx, 5.35 + (dSteps - i - .5) * .48, 1.3, .48, sh, false);
	}
	const divingBoard = {
		minX: plank.position.x - 1.15,
		maxX: 18,
		minZ: 3.8499999999999996,
		maxZ: 5.35,
		topY: 2
	};
	colliders.push({
		kind: "box",
		minX: plank.position.x - 1.15,
		maxX: plank.position.x + 1.15,
		minZ: 4.1499999999999995,
		maxZ: 5.05,
		topY: 2,
		tag: "diving_board"
	});
	const waterPool = {
		minX: poolCx - poolW * .5,
		maxX: 16,
		minZ: poolCz - poolD * .5,
		maxZ: 7.699999999999999,
		surfaceY: waterSurfaceY,
		floorY: poolFloorY
	};
	const chairGroup = new Group();
	const chairX = -3.8;
	const chairZ = -3.4;
	chairGroup.position.set(chairX, 0, chairZ);
	chairGroup.rotation.y = Math.PI * .2;
	const seatMesh = new Mesh(new BoxGeometry(.62, .08, .58), new MeshStandardMaterial({
		color: "#27344f",
		roughness: .85
	}));
	seatMesh.position.set(0, .48, 0);
	seatMesh.castShadow = !isSoftwareGl;
	chairGroup.add(seatMesh);
	const backMesh = new Mesh(new BoxGeometry(.62, .54, .08), new MeshStandardMaterial({
		color: "#1e293b",
		roughness: .82
	}));
	backMesh.position.set(0, .79, -.25);
	backMesh.castShadow = !isSoftwareGl;
	chairGroup.add(backMesh);
	[
		[-.25, -.23],
		[.25, -.23],
		[-.25, .23],
		[.25, .23]
	].forEach(([lx, lz]) => {
		const leg = new Mesh(new CylinderGeometry(.025, .018, .48, 8), darkMetalMat);
		leg.position.set(lx, .24, lz);
		chairGroup.add(leg);
	});
	[-.31, .31].forEach((ax) => {
		const arm = new Mesh(new BoxGeometry(.05, .04, .46), trimMat);
		arm.position.set(ax, .66, -.02);
		chairGroup.add(arm);
		const post = new Mesh(new CylinderGeometry(.02, .02, .18, 8), darkMetalMat);
		post.position.set(ax, .56, .16);
		chairGroup.add(post);
	});
	const tableTop = new Mesh(new CylinderGeometry(.28, .26, .05, 16), woodMat);
	tableTop.position.set(.75, .6, .05);
	chairGroup.add(tableTop);
	const tableStem = new Mesh(new CylinderGeometry(.03, .04, .6, 10), darkMetalMat);
	tableStem.position.set(.75, .3, .05);
	chairGroup.add(tableStem);
	const lantern = new Mesh(new CylinderGeometry(.07, .09, .16, 8), new MeshBasicMaterial({ color: "#fde68a" }));
	lantern.position.set(.75, .71, .05);
	chairGroup.add(lantern);
	arenaGroup.add(chairGroup);
	const chairMarker = new Mesh(new RingGeometry(.55, .62, 24), new MeshBasicMaterial({
		color: "#d4af37",
		transparent: true,
		opacity: .35,
		side: 2
	}));
	chairMarker.rotation.x = -Math.PI / 2;
	chairMarker.position.set(chairX, .015, chairZ);
	arenaGroup.add(chairMarker);
	colliders.push({
		kind: "box",
		minX: -4.14,
		maxX: -3.46,
		minZ: -3.7399999999999998,
		maxZ: -3.06,
		topY: .92
	}, {
		kind: "box",
		minX: chairX + .75 * Math.cos(Math.PI * .2) - .3,
		maxX: chairX + .75 * Math.cos(Math.PI * .2) + .3,
		minZ: chairZ - .75 * Math.sin(Math.PI * .2) - .3,
		maxZ: chairZ - .75 * Math.sin(Math.PI * .2) + .3,
		topY: .65
	});
	const doorX = 0;
	const doorZ = -9.5;
	const doorFrameGroup = new Group();
	doorFrameGroup.position.set(doorX, 0, doorZ);
	const pillarL = new Mesh(new BoxGeometry(.32, 2.75, .42), blockMat);
	pillarL.position.set(-.92, 1.375, 0);
	pillarL.castShadow = !isSoftwareGl;
	const pillarR = pillarL.clone();
	pillarR.position.x = .92;
	const lintel = new Mesh(new BoxGeometry(2.24, .34, .48), trimMat);
	lintel.position.set(0, 2.8, 0);
	doorFrameGroup.add(pillarL, pillarR, lintel);
	const doorHinge = new Group();
	doorHinge.position.set(-.76, 0, 0);
	const doorLeaf = new Mesh(new BoxGeometry(1.52, 2.6, .1), woodMat);
	doorLeaf.position.set(.76, 1.3, 0);
	doorLeaf.castShadow = !isSoftwareGl;
	const doorGlass = new Mesh(new BoxGeometry(.84, 1.05, .12), new MeshPhysicalMaterial({
		color: "#38bdf8",
		transparent: true,
		opacity: .35,
		roughness: .1
	}));
	doorGlass.position.set(.76, 1.72, 0);
	const doorHandle = new Mesh(new SphereGeometry(.065, 10, 10), trimMat);
	doorHandle.position.set(1.36, 1.12, .11);
	const doorHandleBack = doorHandle.clone();
	doorHandleBack.position.z = -.11;
	doorHinge.add(doorLeaf, doorGlass, doorHandle, doorHandleBack);
	doorFrameGroup.add(doorHinge);
	arenaGroup.add(doorFrameGroup);
	const doorState = {
		isOpen: false,
		curAngle: 0
	};
	colliders.push({
		kind: "box",
		minX: -.8,
		maxX: .8,
		minZ: -9.66,
		maxZ: -9.34,
		topY: 2.65,
		tag: "door_closed"
	});
	colliders.push({
		kind: "box",
		minX: -1.1,
		maxX: -.74,
		minZ: -9.74,
		maxZ: -9.26,
		topY: 2.8
	}, {
		kind: "box",
		minX: .74,
		maxX: 1.1,
		minZ: -9.74,
		maxZ: -9.26,
		topY: 2.8
	});
	const chestX = 3.8;
	const chestZ = -3.4;
	const chestGroup = new Group();
	chestGroup.position.set(chestX, 0, chestZ);
	chestGroup.rotation.y = -Math.PI * .2;
	const chestBase = new Mesh(new BoxGeometry(.95, .48, .62), darkMetalMat);
	chestBase.position.y = .24;
	chestBase.castShadow = !isSoftwareGl;
	const chestTrim = new Mesh(new BoxGeometry(1, .06, .66), trimMat);
	chestTrim.position.y = .47;
	const chestLidPivot = new Group();
	chestLidPivot.position.set(0, .48, -.3);
	const chestLid = new Mesh(new BoxGeometry(.96, .22, .64), darkMetalMat);
	chestLid.position.set(0, .11, .3);
	const lidBand = new Mesh(new BoxGeometry(1, .05, .67), trimMat);
	lidBand.position.set(0, .21, .3);
	chestLidPivot.add(chestLid, lidBand);
	const chestLock = new Mesh(new BoxGeometry(.14, .16, .06), cyanGlowMat);
	chestLock.position.set(0, .44, .33);
	const floatGem = new Mesh(new OctahedronGeometry(.16, 0), cyanGlowMat);
	floatGem.position.set(0, .96, 0);
	chestGroup.add(chestBase, chestTrim, chestLidPivot, chestLock, floatGem);
	arenaGroup.add(chestGroup);
	const chestState = {
		isOpen: false,
		lidAngle: 0
	};
	colliders.push({
		kind: "box",
		minX: 3.3,
		maxX: 4.3,
		minZ: -3.76,
		maxZ: -3.04,
		topY: .72
	});
	const carGroup = new Group();
	const carStartPos = new Vector3(-7.5, 0, 6.8);
	carGroup.position.copy(carStartPos);
	const carStartYaw = Math.PI * .42;
	carGroup.rotation.y = carStartYaw;
	const carBodyMat = new MeshStandardMaterial({
		color: "#172033",
		roughness: .28,
		metalness: .65
	});
	const carGlassMat = new MeshPhysicalMaterial({
		color: "#38bdf8",
		transparent: true,
		opacity: .42,
		roughness: .08,
		metalness: .2
	});
	const tireMat = new MeshStandardMaterial({
		color: "#0f1115",
		roughness: .88,
		metalness: .05
	});
	const headlightGlow = new MeshBasicMaterial({ color: "#e0f2fe" });
	const chassis = new Mesh(new BoxGeometry(2.05, .54, 4.35), carBodyMat);
	chassis.position.set(0, .6, 0);
	chassis.castShadow = !isSoftwareGl;
	carGroup.add(chassis);
	const hoodStripe = new Mesh(new BoxGeometry(.36, .04, 1.08), trimMat);
	hoodStripe.position.set(0, .89, 1.54);
	carGroup.add(hoodStripe);
	const bumper = new Mesh(new BoxGeometry(2.1, .16, .22), darkMetalMat);
	bumper.position.set(0, .36, 2.15);
	carGroup.add(bumper);
	[-1.04, 1.04].forEach((sx) => {
		const skirt = new Mesh(new BoxGeometry(.06, .1, 3.2), trimMat);
		skirt.position.set(sx, .36, 0);
		carGroup.add(skirt);
	});
	const cabin = new Mesh(new BoxGeometry(1.78, .72, 1.66), carGlassMat);
	cabin.position.set(0, 1.24, -.25);
	carGroup.add(cabin);
	const windshield = new Mesh(new BoxGeometry(1.74, .82, .06), carGlassMat);
	windshield.position.set(0, 1.22, .76);
	windshield.rotation.x = -.58;
	carGroup.add(windshield);
	const rearGlass = new Mesh(new BoxGeometry(1.74, .82, .06), carGlassMat);
	rearGlass.position.set(0, 1.22, -1.32);
	rearGlass.rotation.x = .62;
	carGroup.add(rearGlass);
	const roof = new Mesh(new BoxGeometry(1.76, .08, 1.52), carBodyMat);
	roof.position.set(0, 1.62, -.25);
	roof.castShadow = !isSoftwareGl;
	carGroup.add(roof);
	const steerWheel = new Mesh(new TorusGeometry(.18, .025, 6, 14), trimMat);
	steerWheel.position.set(-.42, .96, .42);
	steerWheel.rotation.x = -.35;
	carGroup.add(steerWheel);
	const spoiler = new Mesh(new BoxGeometry(1.88, .07, .34), trimMat);
	spoiler.position.set(0, 1.16, -2.02);
	carGroup.add(spoiler);
	[-.65, .65].forEach((px) => {
		const strut = new Mesh(new BoxGeometry(.08, .3, .14), darkMetalMat);
		strut.position.set(px, .98, -2.02);
		carGroup.add(strut);
	});
	[-.68, .68].forEach((lx) => {
		const hl = new Mesh(new BoxGeometry(.42, .12, .08), headlightGlow);
		hl.position.set(lx, .68, 2.18);
		carGroup.add(hl);
		const tl = new Mesh(new BoxGeometry(.5, .1, .08), new MeshBasicMaterial({ color: "#ef4444" }));
		tl.position.set(lx, .72, -2.18);
		carGroup.add(tl);
	});
	const frontWheelPivots = [];
	const allWheelMeshes = [];
	const wheelGeo = new CylinderGeometry(.36, .36, .28, 18);
	wheelGeo.rotateZ(Math.PI / 2);
	const rimGeo = new CylinderGeometry(.22, .22, .3, 12);
	rimGeo.rotateZ(Math.PI / 2);
	[
		[
			-1.02,
			1.32,
			true
		],
		[
			1.02,
			1.32,
			true
		],
		[
			-1.02,
			-1.32,
			false
		],
		[
			1.02,
			-1.32,
			false
		]
	].forEach(([wx, wz, isFront]) => {
		const pivot = new Group();
		pivot.position.set(wx, .36, wz);
		const wheel = new Group();
		const tire = new Mesh(wheelGeo, tireMat);
		tire.castShadow = !isSoftwareGl;
		const rim = new Mesh(rimGeo, trimMat);
		wheel.add(tire, rim);
		pivot.add(wheel);
		carGroup.add(pivot);
		if (isFront) frontWheelPivots.push(pivot);
		allWheelMeshes.push(wheel);
	});
	arenaGroup.add(carGroup);
	const carState = {
		group: carGroup,
		position: carStartPos.clone(),
		yaw: carStartYaw,
		speed: 0,
		steerAngle: 0,
		frontWheelPivots,
		allWheelMeshes,
		headlightGlow,
		occupied: false
	};
	const lootItems = [
		{
			id: "loot_aether_crystal",
			nameAr: "بلورة الأثير السماوية",
			categoryAr: "مورد طاقة",
			rarity: "cyan",
			pos: [
				2.6,
				.48,
				-2.5
			],
			hex: "#38bdf8"
		},
		{
			id: "loot_chest_core",
			nameAr: "نواة الصندوق الذهبية",
			categoryAr: "كنز نادر",
			rarity: "gold",
			pos: [
				3.8,
				1.08,
				-2.5
			],
			hex: "#f5d77f"
		},
		{
			id: "loot_nano_medkit",
			nameAr: "كبسولة النانو العلاجية",
			categoryAr: "إسعاف",
			rarity: "emerald",
			pos: [
				-10.2,
				.48,
				-.2
			],
			hex: "#08eaa0"
		},
		{
			id: "loot_void_shard",
			nameAr: "شظية الفراغ الأرجوانية",
			categoryAr: "مادة تطوير",
			rarity: "violet",
			pos: [
				-7.5,
				1.62,
				-8.5
			],
			hex: "#c084fc"
		},
		{
			id: "loot_hunter_crest",
			nameAr: "وسام قمة الجدار",
			categoryAr: "تذكار صياد",
			rarity: "gold",
			pos: [
				-12.6,
				4.65,
				-.2
			],
			hex: "#fbbf24"
		},
		{
			id: "loot_turbo_chip",
			nameAr: "شريحة تسارع المركبة",
			categoryAr: "تجهيز آلي",
			rarity: "cyan",
			pos: [
				-5.1,
				.48,
				5.8
			],
			hex: "#22d3ee"
		}
	].map((def) => {
		const g = new Group();
		g.position.set(def.pos[0], def.pos[1], def.pos[2]);
		const coreMat = new MeshStandardMaterial({
			color: def.hex,
			emissive: def.hex,
			emissiveIntensity: .72,
			roughness: .18,
			metalness: .45
		});
		const gem = new Mesh(new OctahedronGeometry(.17, 0), coreMat);
		const orbit = new Mesh(new TorusGeometry(.27, .022, 8, 24), new MeshBasicMaterial({
			color: def.hex,
			transparent: true,
			opacity: .7
		}));
		orbit.rotation.x = Math.PI * .42;
		const beaconRing = new Mesh(new RingGeometry(.26, .34, 24), new MeshBasicMaterial({
			color: def.hex,
			transparent: true,
			opacity: .4,
			side: 2
		}));
		beaconRing.rotation.x = -Math.PI / 2;
		beaconRing.position.y = -.34;
		g.add(gem, orbit, beaconRing);
		arenaGroup.add(g);
		return {
			id: def.id,
			nameAr: def.nameAr,
			categoryAr: def.categoryAr,
			rarity: def.rarity,
			position: new Vector3(def.pos[0], def.pos[1], def.pos[2]),
			collected: false,
			mesh: g
		};
	});
	const enemyPos = new Vector3(0, 0, -4.8);
	const enemyMaxHp = 120;
	let enemyHp = enemyMaxHp;
	let enemyHitFlash = 0;
	let enemyRecoil = 0;
	let enemyRespawnTimer = 0;
	const enemyGroup = new Group();
	enemyGroup.name = "KarinTrainingEnemy";
	enemyGroup.position.copy(enemyPos);
	const enemyBodyPivot = new Group();
	enemyGroup.add(enemyBodyPivot);
	const enemyArmorMat = new MeshStandardMaterial({
		color: "#252a38",
		metalness: .78,
		roughness: .3
	});
	const enemyTrimMat = new MeshStandardMaterial({
		color: "#d4af37",
		metalness: .88,
		roughness: .25
	});
	const enemyCoreMat = new MeshStandardMaterial({
		color: "#ff4d4f",
		emissive: "#ef4444",
		emissiveIntensity: 1.65,
		roughness: .14,
		metalness: .2
	});
	const targetRingOuter = new Mesh(new RingGeometry(.76, .9, 36), new MeshBasicMaterial({
		color: "#ef4444",
		transparent: true,
		opacity: .65,
		side: 2
	}));
	targetRingOuter.rotation.x = -Math.PI / 2;
	targetRingOuter.position.y = .025;
	enemyGroup.add(targetRingOuter);
	const targetRingInner = new Mesh(new RingGeometry(.42, .5, 24), new MeshBasicMaterial({
		color: "#f5d77f",
		transparent: true,
		opacity: .55,
		side: 2
	}));
	targetRingInner.rotation.x = -Math.PI / 2;
	targetRingInner.position.y = .028;
	enemyGroup.add(targetRingInner);
	const pedestal = new Mesh(new CylinderGeometry(.44, .54, .16, 12), enemyArmorMat);
	pedestal.position.y = .08;
	pedestal.castShadow = !isSoftwareGl;
	enemyGroup.add(pedestal);
	for (const sx of [-.18, .18]) {
		const leg = new Mesh(new CylinderGeometry(.095, .115, .72, 10), enemyArmorMat);
		leg.position.set(sx, .52, 0);
		leg.castShadow = !isSoftwareGl;
		enemyBodyPivot.add(leg);
		const knee = new Mesh(new OctahedronGeometry(.095, 0), enemyTrimMat);
		knee.position.set(sx, .56, .09);
		enemyBodyPivot.add(knee);
	}
	const pelvis = new Mesh(new CylinderGeometry(.24, .2, .24, 8), enemyArmorMat);
	pelvis.position.y = .94;
	enemyBodyPivot.add(pelvis);
	const torso = new Mesh(new CylinderGeometry(.35, .22, .56, 8), enemyArmorMat);
	torso.scale.set(1.05, 1, .74);
	torso.position.y = 1.32;
	torso.castShadow = !isSoftwareGl;
	enemyBodyPivot.add(torso);
	const chestCore = new Mesh(new OctahedronGeometry(.145, 0), enemyCoreMat);
	chestCore.scale.set(.95, 1.15, .55);
	chestCore.position.set(0, 1.35, .23);
	enemyBodyPivot.add(chestCore);
	for (const sx of [-1, 1]) {
		const pauldron = new Mesh(new SphereGeometry(.19, 12, 10, 0, Math.PI * 2, 0, Math.PI * .65), enemyArmorMat);
		pauldron.position.set(sx * .42, 1.54, 0);
		pauldron.rotation.z = sx * -.45;
		enemyBodyPivot.add(pauldron);
		const trim = new Mesh(new TorusGeometry(.18, .022, 6, 16), enemyTrimMat);
		trim.position.set(sx * .42, 1.48, 0);
		trim.rotation.set(Math.PI / 2, 0, sx * -.45);
		enemyBodyPivot.add(trim);
		const arm = new Mesh(new CylinderGeometry(.068, .082, .52, 8), enemyArmorMat);
		arm.position.set(sx * .44, 1.18, .06);
		arm.rotation.z = sx * .14;
		enemyBodyPivot.add(arm);
	}
	const helm = new Mesh(new OctahedronGeometry(.21, 1), enemyArmorMat);
	helm.scale.set(.88, 1.12, .96);
	helm.position.set(0, 1.82, 0);
	helm.castShadow = !isSoftwareGl;
	enemyBodyPivot.add(helm);
	const visor = new Mesh(new BoxGeometry(.28, .055, .09), enemyCoreMat);
	visor.position.set(0, 1.82, .17);
	enemyBodyPivot.add(visor);
	const crest = new Mesh(new ConeGeometry(.055, .24, 4), enemyTrimMat);
	crest.position.set(0, 2.08, -.02);
	crest.rotation.x = -.25;
	enemyBodyPivot.add(crest);
	const hpCanvas = document.createElement("canvas");
	hpCanvas.width = 256;
	hpCanvas.height = 56;
	const hpCtx = hpCanvas.getContext("2d");
	const hpTex = new CanvasTexture(hpCanvas);
	hpTex.colorSpace = SRGBColorSpace;
	const redrawHpBar = () => {
		hpCtx.clearRect(0, 0, 256, 56);
		hpCtx.fillStyle = "rgba(5, 7, 13, 0.85)";
		hpCtx.strokeStyle = "#d4af37";
		hpCtx.lineWidth = 3;
		hpCtx.beginPath();
		hpCtx.roundRect(14, 14, 228, 28, 10);
		hpCtx.fill();
		hpCtx.stroke();
		const pct = MathUtils.clamp(enemyHp / enemyMaxHp, 0, 1);
		if (pct > 0) {
			const grad = hpCtx.createLinearGradient(20, 0, 236, 0);
			grad.addColorStop(0, "#dc2626");
			grad.addColorStop(1, "#fb923c");
			hpCtx.fillStyle = grad;
			hpCtx.beginPath();
			hpCtx.roundRect(20, 20, Math.max(8, 216 * pct), 16, 6);
			hpCtx.fill();
		}
		hpCtx.fillStyle = "#ffffff";
		hpCtx.font = "bold 14px sans-serif";
		hpCtx.textAlign = "center";
		hpCtx.textBaseline = "middle";
		hpCtx.fillText(enemyHp > 0 ? `${Math.ceil(enemyHp)} / ${enemyMaxHp}` : "تم القضاء عليه", 128, 28);
		hpTex.needsUpdate = true;
	};
	redrawHpBar();
	const hpSprite = new Sprite(new SpriteMaterial({
		map: hpTex,
		transparent: true,
		depthTest: false
	}));
	hpSprite.scale.set(1.55, .34, 1);
	hpSprite.position.set(0, 2.48, 0);
	enemyGroup.add(hpSprite);
	arenaGroup.add(enemyGroup);
	const enemyState = {
		position: enemyPos,
		radius: .72,
		get hp() {
			return enemyHp;
		},
		maxHp: enemyMaxHp,
		get alive() {
			return enemyHp > 0;
		},
		hit: (damage, isPlunge) => {
			if (enemyHp <= 0) return {
				damaged: false,
				defeated: false,
				hp: 0
			};
			enemyHp = Math.max(0, enemyHp - damage);
			enemyHitFlash = .22;
			enemyRecoil = isPlunge ? 1 : .58;
			const defeated = enemyHp === 0;
			if (defeated) enemyRespawnTimer = 2.6;
			redrawHpBar();
			return {
				damaged: true,
				defeated,
				hp: enemyHp
			};
		},
		reset: () => {
			enemyHp = enemyMaxHp;
			enemyHitFlash = 0;
			enemyRecoil = 0;
			enemyRespawnTimer = 0;
			enemyBodyPivot.rotation.set(0, 0, 0);
			enemyBodyPivot.position.y = 0;
			redrawHpBar();
		}
	};
	scene.add(arenaGroup);
	const stepUpHeight = .4;
	const getGroundHeight = (x, z, currentY) => {
		let bestY = 0;
		for (const c of colliders) {
			if (c.kind === "box" && c.tag === "door_closed") continue;
			if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) continue;
			let surfY = 0;
			if (c.kind === "box") surfY = c.topY;
			else {
				const t = c.axis === "x" ? (x - c.minX) / Math.max(c.maxX - c.minX, .001) : (z - c.minZ) / Math.max(c.maxZ - c.minZ, .001);
				surfY = MathUtils.clamp(c.dir === 1 ? t : 1 - t, 0, 1) * c.topY;
			}
			if (surfY <= currentY + stepUpHeight && surfY > bestY) bestY = surfY;
		}
		return bestY;
	};
	const resolveHorizontalCollision = (pos, radius, ignoreDoor = false) => {
		for (const c of colliders) {
			if (c.kind !== "box") continue;
			if (c.tag === "door_closed" && (doorState.isOpen || ignoreDoor)) continue;
			if (pos.y + stepUpHeight >= c.topY) continue;
			const closestX = MathUtils.clamp(pos.x, c.minX, c.maxX);
			const closestZ = MathUtils.clamp(pos.z, c.minZ, c.maxZ);
			const dx = pos.x - closestX;
			const dz = pos.z - closestZ;
			const distSq = dx * dx + dz * dz;
			if (distSq >= radius * radius) continue;
			if (distSq > 1e-5) {
				const dist = Math.sqrt(distSq);
				const push = radius - dist;
				pos.x += dx / dist * push;
				pos.z += dz / dist * push;
			} else {
				const left = pos.x - c.minX;
				const right = c.maxX - pos.x;
				const front = pos.z - c.minZ;
				const back = c.maxZ - pos.z;
				const m = Math.min(left, right, front, back);
				if (m === left) pos.x = c.minX - radius;
				else if (m === right) pos.x = c.maxX + radius;
				else if (m === front) pos.z = c.minZ - radius;
				else pos.z = c.maxZ + radius;
			}
		}
		if (!carState.occupied && pos.y + stepUpHeight < 1.65) {
			const dx = pos.x - carState.position.x;
			const dz = pos.z - carState.position.z;
			const cosY = Math.cos(-carState.yaw);
			const sinY = Math.sin(-carState.yaw);
			const localX = dx * cosY - dz * sinY;
			const localZ = dx * sinY + dz * cosY;
			const halfW = 1.08;
			const halfL = 2.24;
			const clX = MathUtils.clamp(localX, -1.08, halfW);
			const clZ = MathUtils.clamp(localZ, -2.24, halfL);
			const lxDiff = localX - clX;
			const lzDiff = localZ - clZ;
			const dSq = lxDiff * lxDiff + lzDiff * lzDiff;
			if (dSq < radius * radius) {
				let outLX = localX;
				let outLZ = localZ;
				if (dSq > 1e-5) {
					const d = Math.sqrt(dSq);
					const push = radius - d;
					outLX += lxDiff / d * push;
					outLZ += lzDiff / d * push;
				} else outLX = localX >= 0 ? halfW + radius : -1.08 - radius;
				const cosFwd = Math.cos(carState.yaw);
				const sinFwd = Math.sin(carState.yaw);
				pos.x = carState.position.x + outLX * cosFwd - outLZ * sinFwd;
				pos.z = carState.position.z + outLX * sinFwd + outLZ * cosFwd;
			}
		}
		if (enemyHp > 0 && pos.y < 1.95) {
			const dx = pos.x - enemyPos.x;
			const dz = pos.z - enemyPos.z;
			const minD = radius + .52;
			const dSq = dx * dx + dz * dz;
			if (dSq < minD * minD && dSq > 1e-4) {
				const d = Math.sqrt(dSq);
				const push = minD - d;
				pos.x += dx / d * push;
				pos.z += dz / d * push;
			}
		}
	};
	/** Pulls `desired` along the ray from `origin` if any solid collider blocks the line of sight. */
	const clampCameraRay = (origin, desired, pad = .28) => {
		const dirX = desired.x - origin.x;
		const dirY = desired.y - origin.y;
		const dirZ = desired.z - origin.z;
		if (Math.hypot(dirX, dirY, dirZ) < .05) return;
		const steps = 14;
		let safeT = 1;
		for (let s = 1; s <= steps; s++) {
			const t = s / steps;
			const px = origin.x + dirX * t;
			const py = origin.y + dirY * t;
			const pz = origin.z + dirZ * t;
			let hit = false;
			for (let i = 0; i < colliders.length; i++) {
				const c = colliders[i];
				if (c.kind !== "box") continue;
				if (c.tag === "door_closed" && doorState.isOpen) continue;
				if (c.topY < 1.1) continue;
				if (px >= c.minX - pad && px <= c.maxX + pad && pz >= c.minZ - pad && pz <= c.maxZ + pad && py >= -.1 && py <= c.topY + pad * .5) {
					hit = true;
					break;
				}
			}
			if (hit) {
				safeT = Math.max(.22, (s - 1) / steps);
				break;
			}
		}
		if (safeT < 1) desired.set(origin.x + dirX * safeT, Math.max(.55, origin.y + dirY * safeT), origin.z + dirZ * safeT);
	};
	const chairInteractPos = new Vector3(chairX, 0, chairZ);
	const doorInteractPos = new Vector3(doorX, 0, doorZ);
	const chestInteractPos = new Vector3(chestX, 0, chestZ);
	return {
		arenaGroup,
		keyLight,
		arenaRadius: 110,
		climbWalls,
		waterPool,
		divingBoard,
		lootItems,
		enemy: enemyState,
		chair: {
			seatPos: new Vector3(chairX, .04, chairZ),
			facingYaw: chairGroup.rotation.y,
			interactPos: chairInteractPos
		},
		door: {
			interactPos: doorInteractPos,
			get isOpen() {
				return doorState.isOpen;
			},
			toggle: () => {
				doorState.isOpen = !doorState.isOpen;
				return doorState.isOpen;
			}
		},
		chest: {
			interactPos: chestInteractPos,
			get isOpen() {
				return chestState.isOpen;
			},
			open: () => {
				const newlyOpened = !chestState.isOpen;
				chestState.isOpen = true;
				return newlyOpened;
			},
			reset: () => {
				chestState.isOpen = false;
			}
		},
		car: carState,
		update: (playerPos, dt, timeSec) => {
			keyLight.position.set(playerPos.x + 16, playerPos.y + 26, playerPos.z + 14);
			keyLight.target.position.copy(playerPos);
			keyLight.target.updateMatrixWorld();
			waterTex.offset.x = timeSec * .045;
			waterTex.offset.y = Math.sin(timeSec * .6) * .035;
			waterPlane.position.y = waterSurfaceY + Math.sin(timeSec * 1.4) * .015;
			const tgtDoorAng = doorState.isOpen ? -Math.PI * .56 : 0;
			doorState.curAngle = MathUtils.damp(doorState.curAngle, tgtDoorAng, 8, dt);
			doorHinge.rotation.y = doorState.curAngle;
			const tgtLidAng = chestState.isOpen ? -Math.PI * .62 : 0;
			chestState.lidAngle = MathUtils.damp(chestState.lidAngle, tgtLidAng, 7, dt);
			chestLidPivot.rotation.x = chestState.lidAngle;
			floatGem.visible = !chestState.isOpen;
			floatGem.position.y = 1.08 + Math.sin(timeSec * 2.4) * .08;
			floatGem.rotation.y = timeSec * 1.8;
			for (let i = 0; i < lootItems.length; i++) {
				const item = lootItems[i];
				item.mesh.visible = !item.collected;
				if (!item.collected) {
					item.mesh.position.y = item.position.y + Math.sin(timeSec * 2.3 + i) * .08;
					item.mesh.rotation.y = timeSec * 1.4 + i * .7;
				}
			}
			carGroup.position.copy(carState.position);
			carGroup.rotation.y = carState.yaw;
			for (const fp of frontWheelPivots) fp.rotation.y = carState.steerAngle;
			const wheelSpinDelta = carState.speed * dt / .36;
			for (const w of allWheelMeshes) w.rotation.x += wheelSpinDelta;
			headlightGlow.color.set(carState.occupied ? "#ffffff" : "#bae6fd");
			if (enemyHp <= 0 && enemyRespawnTimer > 0) {
				enemyRespawnTimer -= dt;
				if (enemyRespawnTimer <= 0) enemyState.reset();
			}
			if (enemyHitFlash > 0) {
				enemyHitFlash = Math.max(0, enemyHitFlash - dt);
				enemyArmorMat.emissive.set(enemyHitFlash > .04 ? "#ffffff" : "#000000");
				enemyArmorMat.emissiveIntensity = enemyHitFlash > .04 ? 1.15 : 0;
				enemyCoreMat.emissiveIntensity = 3.2;
			} else {
				enemyArmorMat.emissive.set("#000000");
				enemyArmorMat.emissiveIntensity = 0;
				enemyCoreMat.emissiveIntensity = 1.45 + Math.sin(timeSec * 3.4) * .35;
			}
			enemyRecoil = MathUtils.damp(enemyRecoil, 0, 9.5, dt);
			const koTilt = enemyHp <= 0 ? -Math.PI * .42 : 0;
			enemyBodyPivot.rotation.x = MathUtils.damp(enemyBodyPivot.rotation.x, koTilt - enemyRecoil * .45, 12, dt);
			enemyBodyPivot.rotation.z = enemyRecoil > .05 ? Math.sin(timeSec * 42) * enemyRecoil * .14 : 0;
			enemyBodyPivot.position.y = enemyHp > 0 ? Math.sin(timeSec * 2.2) * .025 : -.15;
			targetRingOuter.rotation.z = timeSec * .45;
			targetRingInner.rotation.z = -timeSec * .8;
			targetRingOuter.scale.setScalar(enemyHp > 0 ? 1 + Math.sin(timeSec * 2.8) * .045 : .65);
			if (enemyHp > 0) {
				const dx = playerPos.x - enemyPos.x;
				const dz = playerPos.z - enemyPos.z;
				const desiredYaw = Math.atan2(dx, dz);
				enemyGroup.rotation.y += ((desiredYaw - enemyGroup.rotation.y + Math.PI) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 3.2);
			}
		},
		getGroundHeight,
		resolveHorizontalCollision,
		clampCameraRay,
		resetProps: () => {
			doorState.isOpen = false;
			chestState.isOpen = false;
			for (const item of lootItems) {
				item.collected = false;
				item.mesh.visible = true;
			}
			carState.position.copy(carStartPos);
			carState.yaw = carStartYaw;
			carState.speed = 0;
			carState.steerAngle = 0;
			carState.occupied = false;
			enemyState.reset();
		}
	};
}
// src/engine/movementVfx.ts
function createSlashGlowTexture() {
	const canvas = document.createElement("canvas");
	canvas.width = 256;
	canvas.height = 64;
	const ctx = canvas.getContext("2d");
	if (ctx) {
		ctx.clearRect(0, 0, 256, 64);
		const vGrad = ctx.createLinearGradient(0, 0, 0, 64);
		vGrad.addColorStop(0, "rgba(255,255,255,0)");
		vGrad.addColorStop(.35, "rgba(255,255,255,0.68)");
		vGrad.addColorStop(.75, "rgba(255,255,255,1)");
		vGrad.addColorStop(.95, "rgba(255,255,255,0.58)");
		vGrad.addColorStop(1, "rgba(255,255,255,0)");
		ctx.fillStyle = vGrad;
		ctx.fillRect(0, 0, 256, 64);
		ctx.globalCompositeOperation = "destination-in";
		const hGrad = ctx.createLinearGradient(0, 0, 256, 0);
		hGrad.addColorStop(0, "rgba(255,255,255,0)");
		hGrad.addColorStop(.28, "rgba(255,255,255,0.75)");
		hGrad.addColorStop(.72, "rgba(255,255,255,1)");
		hGrad.addColorStop(1, "rgba(255,255,255,0)");
		ctx.fillStyle = hGrad;
		ctx.fillRect(0, 0, 256, 64);
	}
	const tex = new CanvasTexture(canvas);
	tex.colorSpace = SRGBColorSpace;
	return tex;
}
/**
* Lightweight, zero-external-asset 3D VFX system for the complete movement controller:
* double-jump ring, layered melee slash crescent, hexagonal energy shield, dash streaks,
* water ripples, billowing dust puffs, and loot crystal bursts.
*/
var MovementVfxSystem = class {
	constructor(scene) {
		this.root = new Group();
		this.rings = [];
		this.gems = [];
		this.puffs = [];
		this.ringGeo = new TorusGeometry(.45, .045, 8, 32);
		this.gemGeo = new OctahedronGeometry(.11, 0);
		this.puffGeo = new SphereGeometry(.16, 10, 8);
		this.shieldGroup = new Group();
		this.shieldVisible = false;
		this.slashPivot = new Group();
		this.slashAge = 99;
		this.slashDur = .28;
		this.slashStep = 0;
		this.streaksGroup = new Group();
		this.streaks = [];
		this.scene = scene;
		this.scene.add(this.root);
		const hexGeo = new CircleGeometry(.44, 6);
		this.shieldMat = new MeshBasicMaterial({
			color: "#38bdf8",
			transparent: true,
			opacity: 0,
			side: 2,
			depthWrite: false,
			blending: 2
		});
		const hexMesh = new Mesh(hexGeo, this.shieldMat);
		const hexEdges = new EdgesGeometry(hexGeo);
		this.shieldWireMat = new LineBasicMaterial({
			color: "#bae6fd",
			transparent: true,
			opacity: 0
		});
		const hexLine = new LineSegments(hexEdges, this.shieldWireMat);
		hexLine.position.z = .005;
		this.shieldGroup.add(hexMesh, hexLine);
		const innerRing = new Mesh(new RingGeometry(.24, .27, 6), new MeshBasicMaterial({
			color: "#e0f2fe",
			transparent: true,
			opacity: .55,
			side: 2,
			depthWrite: false,
			blending: 2
		}));
		innerRing.position.z = .01;
		this.shieldGroup.add(innerRing);
		this.shieldGroup.visible = false;
		this.root.add(this.shieldGroup);
		this.slashTex = createSlashGlowTexture();
		const slashGeo = new RingGeometry(.76, 1.46, 36, 1, -Math.PI * .45, Math.PI * .9);
		const coreGeo = new RingGeometry(1.18, 1.38, 32, 1, -Math.PI * .36, Math.PI * .72);
		this.slashMat = new MeshBasicMaterial({
			map: this.slashTex,
			color: "#38bdf8",
			transparent: true,
			opacity: 0,
			side: 2,
			depthWrite: false,
			blending: 2
		});
		this.slashCoreMat = new MeshBasicMaterial({
			map: this.slashTex,
			color: "#f0f9ff",
			transparent: true,
			opacity: 0,
			side: 2,
			depthWrite: false,
			blending: 2
		});
		this.slashMesh = new Mesh(slashGeo, this.slashMat);
		this.slashMesh.rotation.x = Math.PI / 2;
		this.slashCoreMesh = new Mesh(coreGeo, this.slashCoreMat);
		this.slashCoreMesh.rotation.x = Math.PI / 2;
		this.slashCoreMesh.position.y = .015;
		this.slashPivot.add(this.slashMesh, this.slashCoreMesh);
		this.slashPivot.visible = false;
		this.root.add(this.slashPivot);
		this.streakMat = new MeshBasicMaterial({
			color: "#7dd3fc",
			transparent: true,
			opacity: 0,
			depthWrite: false,
			blending: 2
		});
		const streakGeo = new BoxGeometry(.026, .026, 1.15);
		for (let i = 0; i < 8; i++) {
			const mesh = new Mesh(streakGeo, this.streakMat);
			const offsetX = (i % 2 === 0 ? 1 : -1) * (.42 + i % 3 * .24);
			const offsetY = .45 + i * .37 % 1.15;
			const localZ = -(i * .5 % 2.2);
			mesh.position.set(offsetX, offsetY, localZ);
			this.streaksGroup.add(mesh);
			this.streaks.push({
				mesh,
				localZ,
				speed: 10 + i % 3 * 4,
				offsetX,
				offsetY
			});
		}
		this.streaksGroup.visible = false;
		this.root.add(this.streaksGroup);
	}
	spawnRing(pos, color = "#38bdf8", startScale = .45, endScale = 2.3, maxAge = .45, riseSpeed = .35) {
		const mat = new MeshBasicMaterial({
			color,
			transparent: true,
			opacity: .9,
			depthWrite: false,
			blending: 2
		});
		const mesh = new Mesh(this.ringGeo, mat);
		mesh.rotation.x = Math.PI / 2;
		mesh.position.copy(pos);
		mesh.scale.setScalar(startScale);
		this.root.add(mesh);
		this.rings.push({
			mesh,
			mat,
			age: 0,
			maxAge,
			startScale,
			endScale,
			riseSpeed
		});
	}
	spawnDoubleJump(pos) {
		this.spawnRing(new Vector3(pos.x, pos.y + .08, pos.z), "#38bdf8", .45, 2.55, .46, .4);
		this.spawnRing(new Vector3(pos.x, pos.y + .14, pos.z), "#e0f2fe", .28, 1.45, .32, 1.4);
	}
	spawnWaterSplash(pos, waterY) {
		this.spawnRing(new Vector3(pos.x, waterY + .03, pos.z), "#7dd3fc", .4, 2.7, .58, .02);
		this.spawnRing(new Vector3(pos.x, waterY + .05, pos.z), "#f0f9ff", .25, 1.6, .42, .16);
	}
	spawnDustPuff(pos) {
		const puffColors = [
			"#cbd5e1",
			"#94a3b8",
			"#e2e8f0"
		];
		for (let i = 0; i < 4; i++) {
			const ang = i / 4 * Math.PI * 2 + Math.random() * .9;
			const mat = new MeshBasicMaterial({
				color: puffColors[i % puffColors.length],
				transparent: true,
				opacity: .42,
				depthWrite: false
			});
			const mesh = new Mesh(this.puffGeo, mat);
			mesh.position.set(pos.x + Math.cos(ang) * .18, pos.y + .1 + Math.random() * .08, pos.z + Math.sin(ang) * .18);
			const startScale = .55 + Math.random() * .35;
			mesh.scale.set(startScale, startScale * .72, startScale);
			this.root.add(mesh);
			this.puffs.push({
				mesh,
				mat,
				vel: new Vector3(Math.cos(ang) * (.65 + Math.random() * .55), .45 + Math.random() * .45, Math.sin(ang) * (.65 + Math.random() * .55)),
				age: 0,
				maxAge: .45 + Math.random() * .2,
				startScale,
				endScale: startScale * 2.35
			});
		}
	}
	spawnSlash(playerPos, playerYaw, step, colorHex = "#38bdf8") {
		this.slashStep = step;
		this.slashAge = 0;
		this.slashDur = .28;
		this.slashMat.color.set(colorHex);
		this.slashCoreMat.color.set(colorHex === "#ef4444" ? "#fef08a" : "#f0f9ff");
		this.slashPivot.visible = true;
		this.slashPivot.position.set(playerPos.x, playerPos.y + 1.08, playerPos.z);
		if (step === 0) this.slashPivot.rotation.set(.18, playerYaw - .65, .18);
		else if (step === 1) this.slashPivot.rotation.set(-.22, playerYaw + .85, -.35);
		else this.slashPivot.rotation.set(.05, playerYaw, Math.PI * .5);
	}
	spawnPlungeTrail(pos, colorHex = "#38bdf8") {
		this.spawnRing(new Vector3(pos.x, pos.y + .45, pos.z), colorHex, .55, 1.35, .28, 2.6);
	}
	spawnPlungeImpact(pos, colorHex = "#38bdf8", secondaryHex = "#ef4444") {
		this.spawnRing(new Vector3(pos.x, pos.y + .12, pos.z), colorHex, .45, 5.2, .58, .35);
		this.spawnRing(new Vector3(pos.x, pos.y + .22, pos.z), secondaryHex, .3, 3.6, .48, .9);
		this.spawnDustPuff(pos);
		const colors = [
			colorHex,
			secondaryHex,
			"#ffffff",
			"#f5d77f"
		];
		for (let i = 0; i < 14; i++) {
			const ang = i / 14 * Math.PI * 2 + Math.random() * .2;
			const mat = new MeshBasicMaterial({
				color: colors[i % colors.length],
				transparent: true,
				opacity: .95,
				blending: 2
			});
			const mesh = new Mesh(this.gemGeo, mat);
			mesh.position.set(pos.x + Math.cos(ang) * .3, pos.y + .28, pos.z + Math.sin(ang) * .3);
			mesh.scale.setScalar(.9 + Math.random() * .6);
			this.root.add(mesh);
			this.gems.push({
				mesh,
				vel: new Vector3(Math.cos(ang) * (2.6 + Math.random() * 2.2), 3.4 + Math.random() * 2.2, Math.sin(ang) * (2.6 + Math.random() * 2.2)),
				age: 0,
				maxAge: .65 + Math.random() * .28
			});
		}
	}
	spawnLootBurst(pos) {
		this.spawnRing(new Vector3(pos.x, pos.y + .42, pos.z), "#38bdf8", .35, 2.2, .6, .6);
		const colors = [
			"#38bdf8",
			"#a5f3fc",
			"#f5d77f",
			"#60a5fa"
		];
		for (let i = 0; i < 10; i++) {
			const ang = i / 10 * Math.PI * 2;
			const mat = new MeshBasicMaterial({
				color: colors[i % colors.length],
				transparent: true,
				opacity: .95,
				blending: 2
			});
			const mesh = new Mesh(this.gemGeo, mat);
			mesh.position.set(pos.x + Math.cos(ang) * .2, pos.y + .45, pos.z + Math.sin(ang) * .2);
			this.root.add(mesh);
			this.gems.push({
				mesh,
				vel: new Vector3(Math.cos(ang) * (1.2 + Math.random() * .9), 2.6 + Math.random() * 1.4, Math.sin(ang) * (1.2 + Math.random() * .9)),
				age: 0,
				maxAge: 1.05 + Math.random() * .35
			});
		}
	}
	setShieldActive(active) {
		this.shieldVisible = active;
	}
	update(dt, playerPos, playerYaw, showSpeedStreaks) {
		for (let i = this.rings.length - 1; i >= 0; i--) {
			const r = this.rings[i];
			r.age += dt;
			if (r.age >= r.maxAge) {
				this.root.remove(r.mesh);
				r.mat.dispose();
				this.rings.splice(i, 1);
				continue;
			}
			const t = r.age / r.maxAge;
			const eased = 1 - Math.pow(1 - t, 3);
			r.mesh.scale.setScalar(MathUtils.lerp(r.startScale, r.endScale, eased));
			r.mesh.position.y += r.riseSpeed * dt;
			r.mat.opacity = (1 - t) * .88;
		}
		for (let i = this.puffs.length - 1; i >= 0; i--) {
			const p = this.puffs[i];
			p.age += dt;
			if (p.age >= p.maxAge) {
				this.root.remove(p.mesh);
				p.mat.dispose();
				this.puffs.splice(i, 1);
				continue;
			}
			const t = p.age / p.maxAge;
			p.mesh.position.addScaledVector(p.vel, dt);
			p.vel.multiplyScalar(.92);
			const s = MathUtils.lerp(p.startScale, p.endScale, t);
			p.mesh.scale.set(s, s * .72, s);
			p.mat.opacity = (1 - t) * .4;
		}
		for (let i = this.gems.length - 1; i >= 0; i--) {
			const g = this.gems[i];
			g.age += dt;
			if (g.age >= g.maxAge) {
				this.root.remove(g.mesh);
				g.mesh.material.dispose();
				this.gems.splice(i, 1);
				continue;
			}
			g.vel.y -= 4.2 * dt;
			g.mesh.position.addScaledVector(g.vel, dt);
			g.mesh.rotation.y += dt * 5;
			g.mesh.rotation.x += dt * 2.5;
			const t = g.age / g.maxAge;
			g.mesh.material.opacity = 1 - Math.pow(t, 2);
			g.mesh.scale.setScalar(1 - t * .5);
		}
		const targetShieldOp = this.shieldVisible ? .34 : 0;
		this.shieldMat.opacity = MathUtils.damp(this.shieldMat.opacity, targetShieldOp, 18, dt);
		this.shieldWireMat.opacity = MathUtils.damp(this.shieldWireMat.opacity, this.shieldVisible ? .92 : 0, 18, dt);
		this.shieldGroup.visible = this.shieldMat.opacity > .01;
		if (this.shieldGroup.visible) {
			const fwdX = Math.sin(playerYaw);
			const fwdZ = Math.cos(playerYaw);
			const rightX = Math.cos(playerYaw);
			const rightZ = -Math.sin(playerYaw);
			this.shieldGroup.position.set(playerPos.x + fwdX * .78 + rightX * .14, playerPos.y + 1.18, playerPos.z + fwdZ * .78 + rightZ * .14);
			this.shieldGroup.rotation.set(0, playerYaw, this.shieldGroup.rotation.z + dt * .35);
		}
		if (this.slashAge < this.slashDur) {
			this.slashAge += dt;
			const t = Math.min(1, this.slashAge / this.slashDur);
			this.slashPivot.position.set(playerPos.x, playerPos.y + 1.08, playerPos.z);
			const rotZ = (this.slashStep === 1 ? -1 : 1) * (t * 2.2 - 1.1);
			this.slashMesh.rotation.z = rotZ;
			this.slashCoreMesh.rotation.z = rotZ;
			this.slashPivot.scale.setScalar(.85 + t * .45);
			this.slashMat.opacity = Math.sin(t * Math.PI) * .9;
			this.slashCoreMat.opacity = Math.sin(t * Math.PI) * .95;
			this.slashPivot.visible = true;
		} else this.slashPivot.visible = false;
		const targetStreakOp = showSpeedStreaks ? .65 : 0;
		this.streakMat.opacity = MathUtils.damp(this.streakMat.opacity, targetStreakOp, 16, dt);
		this.streaksGroup.visible = this.streakMat.opacity > .02;
		if (this.streaksGroup.visible) {
			this.streaksGroup.position.copy(playerPos);
			this.streaksGroup.rotation.y = playerYaw;
			for (const st of this.streaks) {
				st.localZ -= st.speed * dt;
				if (st.localZ < -2.6) st.localZ = .6;
				st.mesh.position.z = st.localZ;
			}
		}
	}
	dispose() {
		this.scene.remove(this.root);
		this.ringGeo.dispose();
		this.gemGeo.dispose();
		this.puffGeo.dispose();
		this.slashTex.dispose();
		this.root.traverse((obj) => {
			if (obj instanceof Mesh || obj instanceof LineSegments) {
				obj.geometry.dispose();
				if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
				else obj.material.dispose();
			}
		});
	}
};
// src/engine/weaponModels.ts
var WEAPON_MODE_LABELS = {
	dual: "السيفين",
	blue: "الأزرق",
	red: "الأحمر",
	none: "بدون"
};
var cachedTextures = null;
function createCanvas(w, h) {
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	return [canvas, canvas.getContext("2d")];
}
function finalizeTexture(canvas, isAlbedo, repeatX = 1, repeatY = 1) {
	const tex = new CanvasTexture(canvas);
	tex.wrapS = RepeatWrapping;
	tex.wrapT = RepeatWrapping;
	tex.repeat.set(repeatX, repeatY);
	tex.anisotropy = 8;
	if (isAlbedo) tex.colorSpace = SRGBColorSpace;
	tex.needsUpdate = true;
	return tex;
}
function makeDamascusTextures(variant) {
	const w = 256;
	const h = 512;
	const [ac, actx] = createCanvas(w, h);
	const [bc, bctx] = createCanvas(w, h);
	const aGrad = actx.createLinearGradient(0, 0, w, 0);
	if (variant === "blue") {
		aGrad.addColorStop(0, "#e8f6ff");
		aGrad.addColorStop(.14, "#c3dce8");
		aGrad.addColorStop(.45, "#59748b");
		aGrad.addColorStop(.5, "#3b536b");
		aGrad.addColorStop(.55, "#59748b");
		aGrad.addColorStop(.86, "#c3dce8");
		aGrad.addColorStop(1, "#e8f6ff");
	} else {
		aGrad.addColorStop(0, "#ffd4c2");
		aGrad.addColorStop(.13, "#6e474b");
		aGrad.addColorStop(.44, "#241b22");
		aGrad.addColorStop(.5, "#191218");
		aGrad.addColorStop(.56, "#241b22");
		aGrad.addColorStop(.87, "#6e474b");
		aGrad.addColorStop(1, "#ffd4c2");
	}
	actx.fillStyle = aGrad;
	actx.fillRect(0, 0, w, h);
	bctx.fillStyle = "#808080";
	bctx.fillRect(0, 0, w, h);
	for (let i = 0; i < 42; i++) {
		const phase = i * .42;
		const baseY = i / 42 * h;
		actx.beginPath();
		bctx.beginPath();
		for (let x = 0; x <= w; x += 6) {
			const y = baseY + (Math.sin(x * .055 + phase) * 9 + Math.sin(x * .022 - phase * .6) * 14 + Math.cos(x / w * Math.PI * 2 + phase) * 4);
			if (x === 0) {
				actx.moveTo(x, y);
				bctx.moveTo(x, y);
			} else {
				actx.lineTo(x, y);
				bctx.lineTo(x, y);
			}
		}
		actx.strokeStyle = variant === "blue" ? i % 2 === 0 ? "rgba(205, 240, 255, 0.24)" : "rgba(28, 52, 74, 0.30)" : i % 2 === 0 ? "rgba(255, 118, 84, 0.16)" : "rgba(10, 6, 12, 0.42)";
		actx.lineWidth = i % 3 === 0 ? 3.2 : 1.7;
		actx.stroke();
		bctx.strokeStyle = i % 2 === 0 ? "rgba(210,210,210,0.4)" : "rgba(65,65,65,0.4)";
		bctx.lineWidth = 2.2;
		bctx.stroke();
	}
	for (let y = 0; y < h; y += 3) {
		actx.fillStyle = y % 6 === 0 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.035)";
		actx.fillRect(0, y, w, 1);
	}
	const drawHamon = (edgeX, dir) => {
		actx.beginPath();
		actx.moveTo(edgeX, 0);
		for (let y = 0; y <= h; y += 8) {
			const wobble = Math.sin(y * .085) * 6 + Math.cos(y * .031) * 4 + dir * 24;
			actx.lineTo(edgeX + wobble, y);
		}
		actx.lineTo(edgeX, h);
		actx.closePath();
		actx.fillStyle = variant === "blue" ? "rgba(195, 242, 255, 0.34)" : "rgba(255, 110, 64, 0.25)";
		actx.fill();
	};
	drawHamon(0, 1);
	drawHamon(w, -1);
	return {
		albedo: finalizeTexture(ac, true, 1, 1.4),
		bump: finalizeTexture(bc, false, 1, 1.4)
	};
}
function makeRuneTexture(variant) {
	const w = 64;
	const h = 512;
	const [c, ctx] = createCanvas(w, h);
	ctx.fillStyle = variant === "blue" ? "#011828" : "#260406";
	ctx.fillRect(0, 0, w, h);
	const glowGrad = ctx.createLinearGradient(0, 0, w, 0);
	if (variant === "blue") {
		glowGrad.addColorStop(0, "rgba(2, 132, 199, 0)");
		glowGrad.addColorStop(.32, "#0284c7");
		glowGrad.addColorStop(.5, "#e0f2fe");
		glowGrad.addColorStop(.68, "#0284c7");
		glowGrad.addColorStop(1, "rgba(2, 132, 199, 0)");
	} else {
		glowGrad.addColorStop(0, "rgba(220, 38, 38, 0)");
		glowGrad.addColorStop(.32, "#dc2626");
		glowGrad.addColorStop(.5, "#fde047");
		glowGrad.addColorStop(.68, "#dc2626");
		glowGrad.addColorStop(1, "rgba(220, 38, 38, 0)");
	}
	ctx.fillStyle = glowGrad;
	ctx.fillRect(0, 0, w, h);
	ctx.strokeStyle = variant === "blue" ? "#bae6fd" : "#ffedd5";
	ctx.lineWidth = 2.6;
	ctx.lineCap = "round";
	for (let y = 26; y < 492; y += 52) {
		ctx.beginPath();
		if (variant === "blue") {
			ctx.moveTo(w / 2, y - 16);
			ctx.lineTo(45, y);
			ctx.lineTo(w / 2, y + 16);
			ctx.lineTo(w / 2 - 13, y);
			ctx.closePath();
			ctx.moveTo(w / 2 - 17, y - 6);
			ctx.lineTo(49, y + 6);
		} else {
			ctx.moveTo(w / 2 - 14, y - 10);
			ctx.lineTo(w / 2, y - 2);
			ctx.lineTo(46, y - 10);
			ctx.moveTo(w / 2 - 11, y + 4);
			ctx.lineTo(w / 2, y + 16);
			ctx.lineTo(43, y + 4);
			ctx.moveTo(w / 2, y - 14);
			ctx.lineTo(w / 2, y + 12);
		}
		ctx.stroke();
	}
	return finalizeTexture(c, true, 1, 1);
}
function makeGripTextures() {
	const s = 128;
	const [bc, bctx] = createCanvas(s, s);
	const [rc, rctx] = createCanvas(s, s);
	const [hc, hctx] = createCanvas(s, s);
	bctx.fillStyle = "#0c1f38";
	bctx.fillRect(0, 0, s, s);
	rctx.fillStyle = "#3d0c10";
	rctx.fillRect(0, 0, s, s);
	hctx.fillStyle = "#404040";
	hctx.fillRect(0, 0, s, s);
	for (let i = 0; i < 240; i++) {
		const px = i * 47 % s;
		const py = i * 83 % s;
		bctx.fillStyle = "rgba(130, 195, 255, 0.22)";
		bctx.fillRect(px, py, 2, 2);
		rctx.fillStyle = "rgba(255, 165, 100, 0.2)";
		rctx.fillRect(px, py, 2, 2);
	}
	const drawWrap = (ctx, strapColor, highlight, isBump) => {
		const step = 32;
		for (let offset = -128; offset <= 256; offset += step) {
			ctx.strokeStyle = strapColor;
			ctx.lineWidth = 11;
			ctx.beginPath();
			ctx.moveTo(offset, 0);
			ctx.lineTo(offset + s, s);
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(offset, s);
			ctx.lineTo(offset + s, 0);
			ctx.stroke();
			ctx.strokeStyle = highlight;
			ctx.lineWidth = isBump ? 3 : 1.5;
			ctx.beginPath();
			ctx.moveTo(offset + 2, 0);
			ctx.lineTo(offset + s + 2, s);
			ctx.stroke();
		}
	};
	drawWrap(bctx, "#0d1522", "#263a5c", false);
	drawWrap(rctx, "#160b0f", "#4e191e", false);
	drawWrap(hctx, "#c8c8c8", "#ffffff", true);
	return {
		blueAlbedo: finalizeTexture(bc, true, 1, 2.2),
		redAlbedo: finalizeTexture(rc, true, 1, 2.2),
		bump: finalizeTexture(hc, false, 1, 2.2)
	};
}
function getWeaponTextures() {
	if (cachedTextures) return cachedTextures;
	const blueD = makeDamascusTextures("blue");
	const redD = makeDamascusTextures("red");
	const grips = makeGripTextures();
	cachedTextures = {
		blueBladeAlbedo: blueD.albedo,
		blueBladeBump: blueD.bump,
		blueRuneEmissive: makeRuneTexture("blue"),
		redBladeAlbedo: redD.albedo,
		redBladeBump: redD.bump,
		redRuneEmissive: makeRuneTexture("red"),
		blueGripAlbedo: grips.blueAlbedo,
		redGripAlbedo: grips.redAlbedo,
		gripBump: grips.bump
	};
	return cachedTextures;
}
/**
* Builds a true lofted 8-faceted diamond cross-section blade geometry with
* subtle sweep curve, razor-honed front/back edges, flared ricasso, and
* gracefully tapered needle point.
* Local axes:
*   +Y: base (0) -> tip (length)
*   +Z: sharp cutting edge (or front edge)
*   -Z: spine / back edge
*   ±X: flat blade bevel cheeks (ridge thickness)
*/
function buildSculptedBladeGeo(opts) {
	const segs = opts.segments ?? 24;
	const ringPts = 9;
	const positions = [];
	const uvs = [];
	const indices = [];
	for (let i = 0; i <= segs; i++) {
		const t = i / segs;
		const y = t * opts.length;
		let halfW;
		if (t < .08) halfW = MathUtils.lerp(opts.baseWidth * .52, opts.baseWidth * .46, t / .08);
		else if (t < .72) {
			const k = (t - .08) / .64;
			halfW = MathUtils.lerp(opts.baseWidth * .46, opts.maxWidth * .5, Math.sin(k * Math.PI * .68));
		} else {
			const k = (t - .72) / .28;
			halfW = opts.maxWidth * .5 * Math.pow(1 - k, 1.48);
		}
		const sweepZ = -opts.curveZ * Math.pow(t, 1.75);
		const halfT = opts.thickness * .5 * (1 - Math.pow(t, 1.9) * .88);
		const shoulderRatio = opts.singleEdged ? .62 : .48;
		const backT = opts.singleEdged ? halfT * .72 : 5e-4;
		const profile = [
			[
				0,
				y,
				sweepZ + halfW
			],
			[
				halfT * .42,
				y,
				sweepZ + halfW * .68
			],
			[
				halfT,
				y,
				sweepZ + halfW * (.12 - (shoulderRatio - .5))
			],
			[
				halfT * .82,
				y,
				sweepZ - halfW * .52
			],
			[
				backT,
				y,
				sweepZ - halfW
			],
			[
				-backT,
				y,
				sweepZ - halfW
			],
			[
				-halfT * .82,
				y,
				sweepZ - halfW * .52
			],
			[
				-halfT,
				y,
				sweepZ + halfW * (.12 - (shoulderRatio - .5))
			],
			[
				0,
				y,
				sweepZ + halfW
			]
		];
		for (let j = 0; j < ringPts; j++) {
			const [px, py, pz] = profile[j];
			positions.push(px, py, pz);
			uvs.push(j / 8, t);
		}
	}
	for (let i = 0; i < segs; i++) {
		const r0 = i * ringPts;
		const r1 = (i + 1) * ringPts;
		for (let j = 0; j < 8; j++) {
			const a = r0 + j;
			const b = r0 + j + 1;
			const c = r1 + j + 1;
			const d = r1 + j;
			indices.push(a, b, c, a, c, d);
		}
	}
	const geo = new BufferGeometry();
	geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
	geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
	geo.setIndex(indices);
	geo.computeVertexNormals();
	return geo;
}
/** Builds a curved glowing fuller/rune ribbon along both flat faces of the blade */
function buildFullerRuneRibbon(opts) {
	const segs = 16;
	const positions = [];
	const uvs = [];
	const indices = [];
	for (let i = 0; i <= segs; i++) {
		const u = i / segs;
		const t = MathUtils.lerp(opts.startT, opts.endT, u);
		const y = t * opts.length;
		const sweepZ = -opts.curveZ * Math.pow(t, 1.75) + opts.zBias;
		const taper = u < .08 ? u / .08 : u > .85 ? (1 - u) / .15 : 1;
		const hw = opts.width * .5 * Math.max(.1, taper);
		const ox = opts.offsetX * (1 - Math.pow(t, 1.9) * .86);
		positions.push(ox, y, sweepZ - hw, ox, y, sweepZ + hw);
		uvs.push(0, u, 1, u);
	}
	for (let i = 0; i < segs; i++) {
		const a = i * 2;
		indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
	}
	const geo = new BufferGeometry();
	geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
	geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
	geo.setIndex(indices);
	geo.computeVertexNormals();
	return geo;
}
function buildErgonomicGripGeo(length, radiusZ, radiusX) {
	const pts = [];
	const steps = 16;
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const y = (t - .5) * length;
		const profile = 1 + .16 * Math.pow(Math.abs(t - .5) * 2, 1.6) + Math.sin(t * Math.PI * 6) * .045;
		pts.push(new Vector2(radiusZ * profile, y));
	}
	const geo = new LatheGeometry(pts, 16);
	geo.scale(radiusX / radiusZ, 1, 1);
	return geo;
}
function buildWingedGuardShape(variant) {
	const shape = new Shape();
	if (variant === "blue") {
		shape.moveTo(0, .032);
		shape.quadraticCurveTo(.032, .034, .068, .024);
		shape.quadraticCurveTo(.118, .046, .148, .068);
		shape.quadraticCurveTo(.125, .015, .105, -.004);
		shape.quadraticCurveTo(.068, -.018, .032, -.022);
		shape.lineTo(0, -.034);
		shape.lineTo(-.032, -.022);
		shape.quadraticCurveTo(-.068, -.018, -.105, -.004);
		shape.quadraticCurveTo(-.125, .015, -.148, .068);
		shape.quadraticCurveTo(-.118, .046, -.068, .024);
		shape.quadraticCurveTo(-.032, .034, 0, .032);
	} else {
		shape.moveTo(0, .044);
		shape.lineTo(.036, .028);
		shape.quadraticCurveTo(.088, .026, .165, .084);
		shape.quadraticCurveTo(.145, .024, .122, .002);
		shape.lineTo(.145, -.026);
		shape.quadraticCurveTo(.095, -.012, .042, -.026);
		shape.lineTo(0, -.048);
		shape.lineTo(-.042, -.026);
		shape.quadraticCurveTo(-.095, -.012, -.145, -.026);
		shape.lineTo(-.122, .002);
		shape.quadraticCurveTo(-.145, .024, -.165, .084);
		shape.quadraticCurveTo(-.088, .026, -.036, .028);
		shape.lineTo(0, .044);
	}
	return shape;
}
/**
* High-detail Azure Frost Runeblade (`سيف الصقيع الأزرق`).
* Origin (0,0,0) is dead-center of the hand grip; blade extends up along +Y.
*/
function buildBlueSword() {
	const tex = getWeaponTextures();
	const group = new Group();
	group.name = "KarinBlueSword";
	const steelMat = new MeshStandardMaterial({
		map: tex.blueBladeAlbedo,
		bumpMap: tex.blueBladeBump,
		bumpScale: .004,
		metalness: .92,
		roughness: .2,
		envMapIntensity: 1.4
	});
	const guardMetalMat = new MeshStandardMaterial({
		color: "#c8dceb",
		metalness: .9,
		roughness: .24
	});
	const darkMetalMat = new MeshStandardMaterial({
		color: "#1f2e42",
		metalness: .85,
		roughness: .34
	});
	const runeMat = new MeshStandardMaterial({
		color: "#7dd3fc",
		map: tex.blueRuneEmissive,
		emissive: "#0ea5e9",
		emissiveMap: tex.blueRuneEmissive,
		emissiveIntensity: 2,
		metalness: .2,
		roughness: .15,
		side: 2
	});
	const edgeAuraMat = new MeshStandardMaterial({
		color: "#bae6fd",
		emissive: "#38bdf8",
		emissiveIntensity: 1.35,
		roughness: .1,
		metalness: .3,
		transparent: true,
		opacity: .52
	});
	const gripMat = new MeshStandardMaterial({
		map: tex.blueGripAlbedo,
		bumpMap: tex.gripBump,
		bumpScale: .008,
		roughness: .72,
		metalness: .12
	});
	const gemMat = new MeshPhysicalMaterial({
		color: "#0284c7",
		emissive: "#0ea5e9",
		emissiveIntensity: 1.15,
		roughness: .08,
		metalness: .1,
		clearcoat: 1,
		clearcoatRoughness: .06
	});
	const grip = new Mesh(buildErgonomicGripGeo(.22, .02, .015), gripMat);
	grip.castShadow = true;
	group.add(grip);
	for (const ry of [
		-.085,
		-.025,
		.035,
		.095
	]) {
		const ring = new Mesh(new TorusGeometry(.0205, .0036, 8, 20), guardMetalMat);
		ring.scale.set(.76, 1, 1);
		ring.rotation.x = Math.PI / 2;
		ring.position.y = ry;
		group.add(ring);
	}
	const pommelCollar = new Mesh(new CylinderGeometry(.024, .018, .032, 8), darkMetalMat);
	pommelCollar.position.y = -.12;
	group.add(pommelCollar);
	const pommelRing = new Mesh(new TorusGeometry(.022, .0045, 8, 16), guardMetalMat);
	pommelRing.rotation.x = Math.PI / 2;
	pommelRing.position.y = -.132;
	group.add(pommelRing);
	const pommelCrystal = new Mesh(new OctahedronGeometry(.026, 0), gemMat);
	pommelCrystal.scale.set(.85, 1.55, .85);
	pommelCrystal.position.y = -.165;
	group.add(pommelCrystal);
	const guardGeo = new ExtrudeGeometry(buildWingedGuardShape("blue"), {
		depth: .024,
		bevelEnabled: true,
		bevelThickness: .008,
		bevelSize: .006,
		bevelSegments: 2
	});
	guardGeo.center();
	guardGeo.rotateY(Math.PI / 2);
	const guard = new Mesh(guardGeo, guardMetalMat);
	guard.position.y = .125;
	guard.castShadow = true;
	group.add(guard);
	const guardBoss = new Mesh(new CylinderGeometry(.034, .03, .04, 6), darkMetalMat);
	guardBoss.rotation.z = Math.PI / 2;
	guardBoss.scale.set(.85, 1, 1.25);
	guardBoss.position.y = .125;
	group.add(guardBoss);
	for (const sx of [-1, 1]) {
		const gem = new Mesh(new OctahedronGeometry(.019, 1), gemMat);
		gem.scale.set(.55, 1.15, .92);
		gem.position.set(sx * .022, .126, 0);
		group.add(gem);
	}
	for (const sz of [-1, 1]) {
		const shard = new Mesh(new ConeGeometry(.011, .068, 4), edgeAuraMat);
		shard.position.set(0, .165, sz * .122);
		shard.rotation.x = sz * -.52;
		group.add(shard);
	}
	const habakiGeo = new CylinderGeometry(.026, .034, .072, 6);
	habakiGeo.scale(.56, 1, 1.32);
	const habaki = new Mesh(habakiGeo, guardMetalMat);
	habaki.position.y = .175;
	group.add(habaki);
	const bladeLen = 1.06;
	const curveZ = .065;
	const blade = new Mesh(buildSculptedBladeGeo({
		length: bladeLen,
		baseWidth: .082,
		maxWidth: .094,
		thickness: .02,
		curveZ,
		singleEdged: false,
		segments: 26
	}), steelMat);
	blade.position.y = .145;
	blade.castShadow = true;
	group.add(blade);
	for (const side of [-1, 1]) {
		const ribbon = new Mesh(buildFullerRuneRibbon({
			length: bladeLen,
			startT: .06,
			endT: .78,
			width: .021,
			offsetX: side * .0108,
			curveZ,
			zBias: -.002
		}), runeMat);
		ribbon.position.y = .145;
		group.add(ribbon);
	}
	const spineCore = new Mesh(new OctahedronGeometry(.018, 0), edgeAuraMat);
	spineCore.scale.set(.55, 2.8, .85);
	spineCore.position.set(0, .28, -.032);
	group.add(spineCore);
	return group;
}
/**
* High-detail Crimson Inferno Runeblade (`سيف اللهب الأحمر`).
* Origin (0,0,0) is dead-center of the hand grip; blade extends up along +Y.
*/
function buildRedSword() {
	const tex = getWeaponTextures();
	const group = new Group();
	group.name = "KarinRedSword";
	const steelMat = new MeshStandardMaterial({
		map: tex.redBladeAlbedo,
		bumpMap: tex.redBladeBump,
		bumpScale: .005,
		metalness: .9,
		roughness: .22,
		envMapIntensity: 1.45
	});
	const obsidianMat = new MeshStandardMaterial({
		color: "#18131a",
		metalness: .82,
		roughness: .28
	});
	const goldMat = new MeshStandardMaterial({
		color: "#d9a441",
		metalness: .94,
		roughness: .24
	});
	const runeMat = new MeshStandardMaterial({
		color: "#fb923c",
		map: tex.redRuneEmissive,
		emissive: "#ef4444",
		emissiveMap: tex.redRuneEmissive,
		emissiveIntensity: 2.25,
		metalness: .2,
		roughness: .15,
		side: 2
	});
	const emberMat = new MeshStandardMaterial({
		color: "#ffedd5",
		emissive: "#dc2626",
		emissiveIntensity: 1.65,
		roughness: .12,
		metalness: .25,
		transparent: true,
		opacity: .62
	});
	const gripMat = new MeshStandardMaterial({
		map: tex.redGripAlbedo,
		bumpMap: tex.gripBump,
		bumpScale: .009,
		roughness: .74,
		metalness: .1
	});
	const rubyMat = new MeshPhysicalMaterial({
		color: "#b91c1c",
		emissive: "#ef4444",
		emissiveIntensity: 1.35,
		roughness: .08,
		metalness: .12,
		clearcoat: 1,
		clearcoatRoughness: .05
	});
	const grip = new Mesh(buildErgonomicGripGeo(.24, .022, .016), gripMat);
	grip.castShadow = true;
	group.add(grip);
	for (const ry of [
		-.095,
		-.032,
		.032,
		.095
	]) {
		const ring = new Mesh(new TorusGeometry(.022, .004, 8, 20), goldMat);
		ring.scale.set(.75, 1, 1);
		ring.rotation.x = Math.PI / 2;
		ring.position.y = ry;
		group.add(ring);
	}
	const pommelBase = new Mesh(new CylinderGeometry(.026, .018, .038, 6), obsidianMat);
	pommelBase.position.y = -.13;
	group.add(pommelBase);
	for (const sz of [-1, 1]) {
		const claw = new Mesh(new ConeGeometry(.009, .048, 4), goldMat);
		claw.position.set(0, -.155, sz * .018);
		claw.rotation.x = sz * 2.55;
		group.add(claw);
	}
	const pommelRuby = new Mesh(new OctahedronGeometry(.028, 0), rubyMat);
	pommelRuby.scale.set(.8, 1.7, .9);
	pommelRuby.position.y = -.175;
	group.add(pommelRuby);
	const guardGeo = new ExtrudeGeometry(buildWingedGuardShape("red"), {
		depth: .026,
		bevelEnabled: true,
		bevelThickness: .009,
		bevelSize: .007,
		bevelSegments: 2
	});
	guardGeo.center();
	guardGeo.rotateY(Math.PI / 2);
	const guard = new Mesh(guardGeo, obsidianMat);
	guard.position.y = .132;
	guard.castShadow = true;
	group.add(guard);
	const goldTrim = new Mesh(new TorusGeometry(.034, .006, 8, 18), goldMat);
	goldTrim.rotation.y = Math.PI / 2;
	goldTrim.scale.set(1.28, 1.08, .95);
	goldTrim.position.y = .132;
	group.add(goldTrim);
	for (const sx of [-1, 1]) {
		const gem = new Mesh(new OctahedronGeometry(.022, 1), rubyMat);
		gem.scale.set(.55, 1.18, .92);
		gem.position.set(sx * .025, .134, 0);
		group.add(gem);
	}
	for (const sz of [-1, 1]) {
		const horn = new Mesh(new ConeGeometry(.012, .088, 5), goldMat);
		horn.position.set(0, .188, sz * .135);
		horn.rotation.x = sz * -.45;
		group.add(horn);
	}
	const ricassoGeo = new CylinderGeometry(.032, .04, .086, 6);
	ricassoGeo.scale(.55, 1, 1.38);
	const ricasso = new Mesh(ricassoGeo, goldMat);
	ricasso.position.y = .188;
	group.add(ricasso);
	const bladeLen = 1.1;
	const curveZ = .042;
	const blade = new Mesh(buildSculptedBladeGeo({
		length: bladeLen,
		baseWidth: .105,
		maxWidth: .124,
		thickness: .024,
		curveZ,
		singleEdged: true,
		segments: 26
	}), steelMat);
	blade.position.y = .15;
	blade.castShadow = true;
	group.add(blade);
	const toothGeo = new ConeGeometry(.014, .042, 4);
	toothGeo.scale(.45, 1, 1.2);
	for (let i = 0; i < 4; i++) {
		const t = .16 + i * .095;
		const sweepZ = -.042 * Math.pow(t, 1.75);
		const tooth = new Mesh(toothGeo, obsidianMat);
		tooth.position.set(0, .15 + t * bladeLen, sweepZ - .062 - i * .002);
		tooth.rotation.x = -1.18;
		group.add(tooth);
	}
	for (const side of [-1, 1]) {
		const ribbon = new Mesh(buildFullerRuneRibbon({
			length: bladeLen,
			startT: .07,
			endT: .79,
			width: .027,
			offsetX: side * .0128,
			curveZ,
			zBias: -.004
		}), runeMat);
		ribbon.position.y = .15;
		group.add(ribbon);
	}
	const emberGem = new Mesh(new OctahedronGeometry(.022, 0), emberMat);
	emberGem.scale.set(.65, 2.2, .9);
	emberGem.position.set(0, .255, .012);
	group.add(emberGem);
	return group;
}
function disposeObjectSubtree(obj) {
	obj.traverse((child) => {
		if (child instanceof Mesh) {
			child.geometry.dispose();
			const mats = Array.isArray(child.material) ? child.material : [child.material];
			for (const m of mats) m.dispose();
		}
	});
}
function detachExistingWeapons(asset) {
	const toRemove = [];
	asset.root.traverse((obj) => {
		if (obj.userData.karinWeaponMount === true) toRemove.push(obj);
	});
	for (const mount of toRemove) {
		mount.parent?.remove(mount);
		disposeObjectSubtree(mount);
	}
}
function mountSwordInHand(asset, handSide, sword) {
	const mount = new Group();
	mount.name = `KarinWeaponMount_${handSide}`;
	mount.userData.karinWeaponMount = true;
	const vrmHand = asset.vrmAvatar?.vrm.humanoid?.getRawBoneNode(handSide === "right" ? "rightHand" : "leftHand");
	if (vrmHand) {
		asset.root.updateMatrixWorld(true);
		const handWorldQuat = new Quaternion();
		vrmHand.getWorldQuaternion(handWorldQuat);
		const rootWorldQuat = new Quaternion();
		asset.root.getWorldQuaternion(rootWorldQuat);
		const localDesired = new Euler(Math.PI * .42, handSide === "right" ? .22 : -.22, handSide === "right" ? -.26 : .26, "YXZ");
		const desiredWorldQuat = rootWorldQuat.clone().multiply(new Quaternion().setFromEuler(localDesired));
		const localQuat = handWorldQuat.clone().invert().multiply(desiredWorldQuat);
		const handWorldPos = new Vector3();
		vrmHand.getWorldPosition(handWorldPos);
		const palmOffsetWorld = new Vector3(handSide === "right" ? .012 : -.012, -.088, .028).applyQuaternion(rootWorldQuat);
		const palmWorldPos = handWorldPos.add(palmOffsetWorld);
		const localPos = vrmHand.worldToLocal(palmWorldPos.clone());
		mount.position.copy(localPos);
		mount.quaternion.copy(localQuat);
		const worldScale = new Vector3();
		vrmHand.getWorldScale(worldScale);
		const safeS = worldScale.y > .05 ? worldScale.y : 1;
		mount.scale.setScalar(1 / safeS);
		mount.add(sword);
		vrmHand.add(mount);
		return;
	}
	const skHand = handSide === "right" ? asset.rig.rightHand : asset.rig.leftHand;
	if (!skHand) {
		disposeObjectSubtree(sword);
		return;
	}
	mount.position.set(handSide === "right" ? .012 : -.012, -.088, .028);
	mount.rotation.set(Math.PI * .42, handSide === "right" ? .22 : -.22, handSide === "right" ? -.26 : .26);
	mount.add(sword);
	skHand.add(mount);
}
/**
* Equips the chosen weapon loadout cleanly onto the character rig.
* - 'dual': Blue sword in right hand, Red sword in left hand
* - 'blue': Blue sword in right hand
* - 'red':  Red sword in right hand
* - 'none': Unarmed
*/
function attachWeaponToRig(asset, mode) {
	detachExistingWeapons(asset);
	asset.hasWeapon = mode !== "none";
	if (mode === "none") return;
	if (mode === "blue") {
		mountSwordInHand(asset, "right", buildBlueSword());
		return;
	}
	if (mode === "red") {
		mountSwordInHand(asset, "right", buildRedSword());
		return;
	}
	mountSwordInHand(asset, "right", buildBlueSword());
	mountSwordInHand(asset, "left", buildRedSword());
}
// src/components/HudIcons.tsx
var import_jsx_runtime = require_jsx_runtime();
var svgBase = {
	viewBox: "0 0 24 24",
	fill: "none",
	stroke: "currentColor",
	strokeWidth: 1.9,
	strokeLinecap: "round",
	strokeLinejoin: "round",
	"aria-hidden": true
};
/** 1. Walk silhouette */
function IconWalk({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "12",
				cy: "4.5",
				r: "1.9",
				fill: "currentColor",
				stroke: "none"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M12 7.5v5l-2.5 5.5" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M12 12.5l3 5.5" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M9.5 10l2.5-1.5 2.8 1.8" })
		]
	});
}
/** 2. Run / Sprint silhouette */
function IconRun({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "14.5",
				cy: "4.5",
				r: "1.9",
				fill: "currentColor",
				stroke: "none"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M9 9.5l3.5-1.5 2.5 2.5 2.5-.5" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M12.5 8l-1.5 5-3.5 3.5" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M11 13l4.2 1.8 1.3 4.2" })
		]
	});
}
/** High-speed sprint silhouette with speed trails */
function IconSprint({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "15.5",
				cy: "4.5",
				r: "1.8",
				fill: "currentColor",
				stroke: "none"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M3 8h4M2 12h3M4 16h3" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M9.5 9.5l4-1.5 2.5 2.2 2.5-.7" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M13.5 8l-1.5 4.5-3.5 4" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M12 12.5l4.5 1.5 1 4" })
		]
	});
}
/** 3. Jump silhouette */
function IconJump({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "12",
				cy: "4.5",
				r: "1.9",
				fill: "currentColor",
				stroke: "none"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M7.5 6.5l4.5 2.5 4.5-2.5" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M12 9v4.5" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M12 13.5l-3.5 3.5 1.2 2" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M12 13.5l3.5 2.5-1 3" })
		]
	});
}
/** 4. Crouch silhouette */
function IconCrouch({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "13.5",
				cy: "7.5",
				r: "1.9",
				fill: "currentColor",
				stroke: "none"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M13 10.2l-3.5 2.3 2.5 2.5-2 4" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M13 10.5l3 2.5-1 4.5" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M6 19h12",
				strokeWidth: "1.4",
				opacity: "0.65"
			})
		]
	});
}
/** 5. Prone / lying flat silhouette */
function IconProne({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "18.2",
				cy: "12.5",
				r: "1.8",
				fill: "currentColor",
				stroke: "none"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M4 16.5h13l2-2" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M15.5 16.5l1.8-2.2" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M3 19h18",
				strokeWidth: "1.4",
				opacity: "0.6"
			})
		]
	});
}
/** 6. Attack (Bold solid-silhouette punch fist matching reference HUD) */
function IconFistAttack({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("path", {
			d: "M6.5 11.2V8a1.4 1.4 0 0 1 2.8 0v2.6h.4V7.2a1.4 1.4 0 0 1 2.8 0v3.4h.4V7.6a1.4 1.4 0 0 1 2.8 0v3h.3V8.9a1.35 1.35 0 0 1 2.7 0v5.3c0 3-2.2 5.3-5.4 5.3h-2.5c-2.6 0-4.7-1.5-5.6-4l-.6-1.8a1.4 1.4 0 0 1 2.5-1.2l.8 1.4",
			fill: "currentColor",
			fillOpacity: "0.88",
			stroke: "currentColor",
			strokeWidth: "1.2"
		}), /* @__PURE__ */ import_jsx_runtime.jsx("path", {
			d: "M8.8 10.6V13M12 10.6V13M15.2 10.6V13M6.8 14h8.6",
			stroke: "#050b0e",
			strokeWidth: "1.35"
		})]
	});
}
/** 7. Defense (Sky-blue Shield) */
function IconShieldBlock({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("path", {
			d: "M12 3.5l7 2.8v5.2c0 4.6-2.9 7.8-7 9.5-4.1-1.7-7-4.9-7-9.5V6.3l7-2.8z",
			fill: "currentColor",
			fillOpacity: "0.2"
		}), /* @__PURE__ */ import_jsx_runtime.jsx("path", {
			d: "M12 7.5v8.5M8.5 11.2h7",
			strokeWidth: "1.6"
		})]
	});
}
/** 9. Interact (Open Palm Hand ✋) */
function IconInteractHand({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M8 12.5V6.5a1.1 1.1 0 0 1 2.2 0V11" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M10.2 11V4.8a1.1 1.1 0 0 1 2.2 0V11" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M12.4 11V5.4a1.1 1.1 0 0 1 2.2 0V11.5" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M14.6 11.5V7.6a1.1 1.1 0 0 1 2.2 0v6.2c0 3.2-2.2 5.7-5.2 5.7h-1.2c-2.3 0-4.2-1.5-4.9-3.8l-1-3.1a1.1 1.1 0 0 1 2-.9l1.5 2.1" })
		]
	});
}
/** 10. Enter Car silhouette */
function IconCarEnter({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M5 12l1.8-4.4A2 2 0 0 1 8.7 6.4h6.6a2 2 0 0 1 1.9 1.2L19 12",
				fill: "currentColor",
				fillOpacity: "0.14"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
				x: "3.5",
				y: "12",
				width: "17",
				height: "5",
				rx: "1.6",
				fill: "currentColor",
				fillOpacity: "0.16"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "7",
				cy: "17.5",
				r: "1.6"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "17",
				cy: "17.5",
				r: "1.6"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M6.5 14.5h1.8M15.7 14.5h1.8",
				strokeWidth: "1.8"
			})
		]
	});
}
/** 11. Exit Car silhouette (vehicle + outward arrow) */
function IconCarExit({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M4 17V7.5A1.5 1.5 0 0 1 5.5 6h5.5l2 3v8" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M4 13h7" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M14 12h6.5m-2.5-2.5l2.5 2.5-2.5 2.5" })
		]
	});
}
/** 12. Steering Wheel */
function IconSteeringWheel({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "12",
				cy: "12",
				r: "8.5"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "12",
				cy: "12",
				r: "2.2"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M4 11h6m4 0h6M12 14.2V20" })
		]
	});
}
/** Vehicle Horn (بوري) */
function IconHorn({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("path", {
			d: "M4 14.5h4.5L15 18V6L8.5 9.5H4a1.2 1.2 0 0 0-1.2 1.2v2.6A1.2 1.2 0 0 0 4 14.5z",
			fill: "currentColor",
			fillOpacity: "0.16"
		}), /* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M18 9.2a4 4 0 0 1 0 5.6M20.3 7a7 7 0 0 1 0 10" })]
	});
}
/** Flip / Somersault pose icon */
function IconFlip({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M4.5 12a7.5 7.5 0 1 1 2.2 5.3" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M4.5 16.5V12H9" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "12",
				cy: "12",
				r: "2.2",
				fill: "currentColor",
				stroke: "none"
			})
		]
	});
}
/** Roll pose icon */
function IconRoll({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "12",
				cy: "12",
				r: "5",
				strokeDasharray: "3 2"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "12",
				cy: "10.2",
				r: "1.6",
				fill: "currentColor",
				stroke: "none"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M9.5 14a3.2 3.2 0 0 0 5 0" })
		]
	});
}
/** Slide pose icon */
function IconSlide({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "9.5",
				cy: "6.5",
				r: "1.8",
				fill: "currentColor",
				stroke: "none"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M10.5 9.2l2.5 4.3 6 1.5" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M10.5 9.5L7 12.5" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M4 18.5h16",
				opacity: "0.6"
			})
		]
	});
}
/** Wall jump icon */
function IconWallJump({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M4.5 4v16",
				strokeWidth: "2.2"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "15",
				cy: "6.5",
				r: "1.8",
				fill: "currentColor",
				stroke: "none"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M14.5 9l-3 3.5-3.5-1" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M11.5 12.5l4.5 2.5-1.5 4" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M9 17.5l3-3" })
		]
	});
}
/** Sit on chair icon */
function IconSit({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "10.5",
				cy: "5.5",
				r: "1.8",
				fill: "currentColor",
				stroke: "none"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M10.5 8v5.5h5v4.5" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M6.5 10.5v8.5M6.5 15.5h7.5v3.5",
				opacity: "0.7"
			})
		]
	});
}
/** Open Door icon */
function IconDoorOpen({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M6 20V5a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 16 5v15" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M4 20h16" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "13.2",
				cy: "12",
				r: "0.9",
				fill: "currentColor",
				stroke: "none"
			})
		]
	});
}
/** Loot Chest / Pickup icon */
function IconPickupLoot({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("path", {
			d: "M4.5 9.5l7.5-4 7.5 4v5.5l-7.5 4-7.5-4V9.5z",
			fill: "currentColor",
			fillOpacity: "0.16"
		}), /* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M4.5 9.5L12 13.5l7.5-4M12 13.5V19" })]
	});
}
/** Steer Left Arrow */
function IconArrowLeft({ className = "h-6 w-6" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsx("svg", {
		...svgBase,
		className,
		children: /* @__PURE__ */ import_jsx_runtime.jsx("path", {
			d: "M19 12H5m6-6l-6 6 6 6",
			strokeWidth: "2.3"
		})
	});
}
/** Steer Right Arrow */
function IconArrowRight({ className = "h-6 w-6" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsx("svg", {
		...svgBase,
		className,
		children: /* @__PURE__ */ import_jsx_runtime.jsx("path", {
			d: "M5 12h14m-6-6l6 6-6 6",
			strokeWidth: "2.3"
		})
	});
}
/** Distinct Gas / Accelerator Pedal (tall angled pedal + upward speed chevrons) */
function IconGasPedal({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M7.5 19.5l2.2-11.5h6.8l-1 11.5z",
				fill: "currentColor",
				fillOpacity: "0.28"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M9.2 15.8h6M9.8 12.5h5.6",
				strokeWidth: "1.6"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M10.5 6.8l3.2-2.8 3.2 2.8",
				strokeWidth: "2.1"
			})
		]
	});
}
/** Distinct Brake Pedal (wide flat pedal + stop bar) */
function IconBrakePedal({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
				x: "4.5",
				y: "10.5",
				width: "15",
				height: "8.5",
				rx: "2",
				fill: "currentColor",
				fillOpacity: "0.28"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M7.5 13.5v2.5M12 13.5v2.5M16.5 13.5v2.5",
				strokeWidth: "1.8"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M8 6.5h8",
				strokeWidth: "2.4"
			})
		]
	});
}
/** Inventory Backpack icon */
function IconInventoryBag({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M9 6.5V5a3 3 0 0 1 6 0v1.5" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
				x: "5",
				y: "6.5",
				width: "14",
				height: "13.5",
				rx: "3",
				fill: "currentColor",
				fillOpacity: "0.16"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M5 12h14M9.5 12v2.5M14.5 12v2.5",
				strokeWidth: "1.7"
			})
		]
	});
}
/** Close X icon */
function IconClose({ className = "h-4 w-4" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsx("svg", {
		...svgBase,
		className,
		children: /* @__PURE__ */ import_jsx_runtime.jsx("path", {
			d: "M6 6l12 12M18 6L6 18",
			strokeWidth: "2.2"
		})
	});
}
/** Crisp crossed/angled sword icon for weapon toggle & sword attacks */
function IconSword({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M19.5 4.5L9.5 14.5",
				strokeWidth: "2.1"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M19.5 4.5l-4.2 1.1L7.8 13l3.2 3.2 7.4-7.5 1.1-4.2z",
				fill: "currentColor",
				fillOpacity: "0.24"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M6.8 11.8l5.4 5.4",
				strokeWidth: "2.2"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M8.8 15.2l-3.6 3.6",
				strokeWidth: "2.2"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "4.5",
				cy: "19.5",
				r: "1.2",
				fill: "currentColor",
				stroke: "none"
			})
		]
	});
}
/** Aerial dive / plunge sword strike downward icon */
function IconPlungeAttack({ className = "h-5 w-5" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M12 3v12.5",
				strokeWidth: "2.2"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M8.5 7.5h7",
				strokeWidth: "2"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("path", {
				d: "M9.5 13l2.5 3.5 2.5-3.5",
				fill: "currentColor",
				fillOpacity: "0.3"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("ellipse", {
				cx: "12",
				cy: "18.8",
				rx: "7",
				ry: "2"
			})
		]
	});
}
/** Concentric radial speed gauge icon for 3-zone integrated speed mode */
function IconSpeedGauge({ className = "h-4 w-4" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
		...svgBase,
		className,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "12",
				cy: "12",
				r: "9",
				opacity: "0.55"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "12",
				cy: "12",
				r: "5.5",
				opacity: "0.8"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
				cx: "12",
				cy: "12",
				r: "2.2",
				fill: "currentColor",
				stroke: "none"
			})
		]
	});
}
// src/utils/audioManager.ts
/**
* Shared single Web AudioContext manager for the entire KARINS application.
* Prevents spawning multiple AudioContexts per button press on mobile WebViews.
*/
var sharedCtx = null;
function getAudioContextCtor() {
	if (typeof window === "undefined") return null;
	return window.AudioContext || window.webkitAudioContext || null;
}
function getSharedAudioContext() {
	const Ctor = getAudioContextCtor();
	if (!Ctor) return null;
	if (!sharedCtx || sharedCtx.state === "closed") try {
		sharedCtx = new Ctor();
	} catch {
		return null;
	}
	if (sharedCtx.state === "suspended") sharedCtx.resume().catch(() => {});
	return sharedCtx;
}
function playToneSequence(freqs, options) {
	try {
		const ctx = getSharedAudioContext();
		if (!ctx) return;
		const duration = options?.duration ?? .24;
		const peakGain = options?.gain ?? .06;
		const type = options?.type ?? "sine";
		const stagger = options?.stagger ?? 0;
		freqs.forEach((freq, idx) => {
			const start = ctx.currentTime + idx * stagger;
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = type;
			osc.frequency.setValueAtTime(freq, start);
			gain.gain.setValueAtTime(8e-4, start);
			gain.gain.exponentialRampToValueAtTime(peakGain, start + .02);
			gain.gain.exponentialRampToValueAtTime(8e-4, start + duration);
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start(start);
			osc.stop(start + duration + .02);
		});
	} catch {}
}
function playCarHornSound() {
	playToneSequence([392, 494], {
		duration: .28,
		gain: .075,
		type: "sawtooth",
		stagger: 0
	});
}
function playPickupSound() {
	playToneSequence([
		523.25,
		659.25,
		783.99
	], {
		duration: .16,
		gain: .05,
		type: "triangle",
		stagger: .05
	});
}
function playJumpSound(isDouble = false) {
	playToneSequence(isDouble ? [340, 520] : [240, 360], {
		duration: .12,
		gain: .035,
		type: "sine",
		stagger: .035
	});
}
function playAttackSound(comboStep) {
	const base = comboStep === 2 ? 190 : comboStep === 1 ? 260 : 220;
	playToneSequence([base, base * .62], {
		duration: .11,
		gain: .045,
		type: "square",
		stagger: .02
	});
}
function playDoorSound(isOpen) {
	playToneSequence(isOpen ? [200, 300] : [300, 180], {
		duration: .18,
		gain: .04,
		type: "triangle",
		stagger: .06
	});
}
function playPlungeLaunchSound() {
	playToneSequence([
		580,
		340,
		190
	], {
		duration: .15,
		gain: .045,
		type: "sawtooth",
		stagger: .04
	});
}
function playPlungeImpactSound() {
	playToneSequence([
		150,
		95,
		62
	], {
		duration: .28,
		gain: .075,
		type: "triangle",
		stagger: .025
	});
}
// src/components/CharacterTestArenaView.tsx
var SPEED_MODE_ORDER = [
	"integrated",
	"walk",
	"run",
	"sprint"
];
var SPEED_MODE_LABELS = {
	integrated: "مدمج",
	walk: "مشي",
	run: "جري",
	sprint: "عدو سريع"
};
var WEAPON_MODE_ORDER = [
	"dual",
	"blue",
	"red",
	"none"
];
var _camFocus = new Vector3();
var _desiredCamPos = new Vector3();
var _forward = new Vector3();
var _right = new Vector3();
var _moveVec = new Vector3();
var _tmpVec = new Vector3();
var INTERACT_LABELS = {
	chair: "جلوس",
	stand: "القيام",
	door: "فتح الباب",
	car_enter: "ركوب السيارة",
	car_exit: "خروج"
};
var RARITY_STYLES = {
	gold: "border-[#f5d77f]/75 text-[#f5d77f] bg-[#f5d77f]/12",
	cyan: "border-[#38bdf8]/75 text-[#7dd3fc] bg-[#38bdf8]/12",
	emerald: "border-[#08eaa0]/75 text-[#08eaa0] bg-[#08eaa0]/12",
	violet: "border-[#c084fc]/75 text-[#e9d5ff] bg-[#c084fc]/12"
};
function shortestAngleDiff(current, target) {
	let diff = (target - current + Math.PI) % (Math.PI * 2) - Math.PI;
	if (diff < -Math.PI) diff += Math.PI * 2;
	return diff;
}
function safeSetPointerCapture(el, pointerId) {
	try {
		if (!el.hasPointerCapture(pointerId)) el.setPointerCapture(pointerId);
	} catch {}
}
function safeReleasePointerCapture(el, pointerId) {
	try {
		if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
	} catch {}
}
function CharacterTestArenaView({ character, onOpenCustomize, onExitArena }) {
	const containerRef = import_react.useRef(null);
	const radarCanvasRef = import_react.useRef(null);
	const [isLoading, setIsLoading] = import_react.useState(true);
	const [camPreset, setCamPreset] = import_react.useState("mid");
	const [knobOffset, setKnobOffset] = import_react.useState({
		x: 0,
		y: 0
	});
	const [animLabel, setAnimLabel] = import_react.useState("idle");
	const [hudContext, setHudContext] = import_react.useState("explore");
	const [interactPrompt, setInteractPrompt] = import_react.useState(null);
	const [carSpeedKmh, setCarSpeedKmh] = import_react.useState(0);
	const [isCrouchUi, setIsCrouchUi] = import_react.useState(false);
	const [isProneUi, setIsProneUi] = import_react.useState(false);
	const [isBlockUi, setIsBlockUi] = import_react.useState(false);
	const [hornActive, setHornActive] = import_react.useState(false);
	const [nearbyLootUi, setNearbyLootUi] = import_react.useState([]);
	const [inventoryOpen, setInventoryOpen] = import_react.useState(false);
	const [inventoryItems, setInventoryItems] = import_react.useState([]);
	const [lootNotice, setLootNotice] = import_react.useState(null);
	const [activeBuffLabel, setActiveBuffLabel] = import_react.useState(null);
	const [weaponMode, setWeaponMode] = import_react.useState("dual");
	const [speedMode, setSpeedMode] = import_react.useState("integrated");
	const [joyZone, setJoyZone] = import_react.useState("idle");
	const [isAirborneUi, setIsAirborneUi] = import_react.useState(false);
	const joystickVecRef = import_react.useRef({
		x: 0,
		y: 0
	});
	const joystickActiveRef = import_react.useRef(false);
	const weaponModeRef = import_react.useRef("dual");
	const speedModeRef = import_react.useRef("integrated");
	const loadedAssetRef = import_react.useRef(null);
	const camDistanceRef = import_react.useRef(5.6);
	const camYawRef = import_react.useRef(0);
	const camPitchRef = import_react.useRef(.32);
	const keysRef = import_react.useRef({});
	const lastDirTapRef = import_react.useRef({
		code: "",
		time: 0
	});
	const lastJoyFlickRef = import_react.useRef({
		x: 0,
		y: 0,
		time: 0,
		armed: false
	});
	const carSteerRef = import_react.useRef(0);
	const carThrottleRef = import_react.useRef(0);
	const steerLeftPtrsRef = import_react.useRef(/* @__PURE__ */ new Set());
	const steerRightPtrsRef = import_react.useRef(/* @__PURE__ */ new Set());
	const gasPtrsRef = import_react.useRef(/* @__PURE__ */ new Set());
	const brakePtrsRef = import_react.useRef(/* @__PURE__ */ new Set());
	const blockPtrsRef = import_react.useRef(/* @__PURE__ */ new Set());
	const hornFlashTimerRef = import_react.useRef(0);
	const speedBuffTimerRef = import_react.useRef(0);
	const jumpBuffTimerRef = import_react.useRef(0);
	const shieldBuffTimerRef = import_react.useRef(0);
	const noticeTimerRef = import_react.useRef(null);
	const hornTimerRef = import_react.useRef(null);
	const buffLabelTimerRef = import_react.useRef(null);
	const syncCarSteer = () => {
		carSteerRef.current = (steerLeftPtrsRef.current.size > 0 ? 1 : 0) - (steerRightPtrsRef.current.size > 0 ? 1 : 0);
	};
	const syncCarThrottle = () => {
		carThrottleRef.current = (gasPtrsRef.current.size > 0 ? 1 : 0) - (brakePtrsRef.current.size > 0 ? 1 : 0);
	};
	const clearAllControlPointers = () => {
		steerLeftPtrsRef.current.clear();
		steerRightPtrsRef.current.clear();
		gasPtrsRef.current.clear();
		brakePtrsRef.current.clear();
		blockPtrsRef.current.clear();
		carSteerRef.current = 0;
		carThrottleRef.current = 0;
		blockHeldRef.current = false;
	};
	const jumpQueuedRef = import_react.useRef(false);
	const rollQueuedRef = import_react.useRef(false);
	const slideQueuedRef = import_react.useRef(false);
	const crouchToggleQueuedRef = import_react.useRef(false);
	const crouchOrSlideKeyRef = import_react.useRef(false);
	const proneQueuedRef = import_react.useRef(false);
	const dodgeQueuedRef = import_react.useRef(false);
	const dodgeVecRef = import_react.useRef({
		x: 0,
		y: -1
	});
	const attackQueuedRef = import_react.useRef(false);
	const blockHeldRef = import_react.useRef(false);
	const interactQueuedRef = import_react.useRef(false);
	const flipQueuedRef = import_react.useRef(null);
	const bufferedActionRef = import_react.useRef(null);
	const pickLootIdRef = import_react.useRef(null);
	const resetPlayerTriggerRef = import_react.useRef(false);
	const joyPointerIdRef = import_react.useRef(null);
	const joyOriginRef = import_react.useRef({
		x: 0,
		y: 0
	});
	const joyMaxRadiusRef = import_react.useRef(52);
	const lookPointerIdRef = import_react.useRef(null);
	const lookLastRef = import_react.useRef({
		x: 0,
		y: 0
	});
	import_react.useEffect(() => {
		camDistanceRef.current = camPreset === "near" ? 3.8 : camPreset === "far" ? 8.4 : 5.6;
	}, [camPreset]);
	import_react.useEffect(() => {
		weaponModeRef.current = weaponMode;
		if (loadedAssetRef.current) attachWeaponToRig(loadedAssetRef.current, weaponMode);
	}, [weaponMode]);
	import_react.useEffect(() => {
		speedModeRef.current = speedMode;
	}, [speedMode]);
	import_react.useEffect(() => {
		return () => {
			if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
			if (hornTimerRef.current !== null) window.clearTimeout(hornTimerRef.current);
			if (buffLabelTimerRef.current !== null) window.clearTimeout(buffLabelTimerRef.current);
		};
	}, []);
	const showNotice = (msg) => {
		if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
		setLootNotice(msg);
		noticeTimerRef.current = window.setTimeout(() => {
			setLootNotice((prev) => prev === msg ? null : prev);
			noticeTimerRef.current = null;
		}, 1800);
	};
	const showBuffToast = (label, ms) => {
		if (buffLabelTimerRef.current !== null) window.clearTimeout(buffLabelTimerRef.current);
		setActiveBuffLabel(label);
		buffLabelTimerRef.current = window.setTimeout(() => {
			setActiveBuffLabel(null);
			buffLabelTimerRef.current = null;
		}, ms);
	};
	const triggerHorn = () => {
		hornFlashTimerRef.current = .45;
		setHornActive(true);
		playCarHornSound();
		if (hornTimerRef.current !== null) window.clearTimeout(hornTimerRef.current);
		hornTimerRef.current = window.setTimeout(() => {
			setHornActive(false);
			hornTimerRef.current = null;
		}, 320);
	};
	import_react.useEffect(() => {
		const DIR_CODES = [
			"KeyW",
			"KeyA",
			"KeyS",
			"KeyD",
			"ArrowUp",
			"ArrowDown",
			"ArrowLeft",
			"ArrowRight"
		];
		const onKeyDown = (e) => {
			if (e.repeat && [
				"Space",
				"KeyC",
				"KeyE",
				"KeyZ",
				"KeyJ",
				"KeyH",
				"KeyV",
				"ControlLeft",
				"ControlRight",
				"Digit1",
				"Digit2",
				...DIR_CODES
			].includes(e.code)) return;
			keysRef.current[e.code] = true;
			if (DIR_CODES.includes(e.code)) {
				const now = performance.now();
				if (lastDirTapRef.current.code === e.code && now - lastDirTapRef.current.time < 270) {
					const dx = e.code === "KeyD" || e.code === "ArrowRight" ? 1 : e.code === "KeyA" || e.code === "ArrowLeft" ? -1 : 0;
					const dy = e.code === "KeyW" || e.code === "ArrowUp" ? 1 : e.code === "KeyS" || e.code === "ArrowDown" ? -1 : 0;
					dodgeVecRef.current = {
						x: dx,
						y: dy
					};
					dodgeQueuedRef.current = true;
					lastDirTapRef.current.time = 0;
				} else lastDirTapRef.current = {
					code: e.code,
					time: now
				};
			}
			if (e.code === "Space") {
				e.preventDefault();
				if (blockHeldRef.current && (keysRef.current["KeyS"] || keysRef.current["ArrowDown"])) {
					dodgeVecRef.current = {
						x: 0,
						y: -1
					};
					dodgeQueuedRef.current = true;
				} else jumpQueuedRef.current = true;
			} else if (e.code === "KeyC") rollQueuedRef.current = true;
			else if (e.code === "KeyV") slideQueuedRef.current = true;
			else if (e.code === "ControlLeft" || e.code === "ControlRight") crouchOrSlideKeyRef.current = true;
			else if (e.code === "KeyZ") proneQueuedRef.current = true;
			else if (e.code === "KeyJ") attackQueuedRef.current = true;
			else if (e.code === "KeyK") blockHeldRef.current = true;
			else if (e.code === "KeyE") interactQueuedRef.current = true;
			else if (e.code === "KeyH") triggerHorn();
			else if (e.code === "Digit1") flipQueuedRef.current = "front_flip";
			else if (e.code === "Digit2") flipQueuedRef.current = "backflip";
		};
		const onKeyUp = (e) => {
			keysRef.current[e.code] = false;
			if (e.code === "KeyK") blockHeldRef.current = false;
		};
		window.addEventListener("keydown", onKeyDown);
		window.addEventListener("keyup", onKeyUp);
		return () => {
			window.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("keyup", onKeyUp);
		};
	}, []);
	import_react.useEffect(() => {
		const container = containerRef.current;
		if (!container) return;
		let disposed = false;
		setIsLoading(true);
		const scene = new Scene();
		const width = Math.max(container.clientWidth, 1);
		const height = Math.max(container.clientHeight, 1);
		const camera = new PerspectiveCamera(width < height ? 56 : 50, width / height, .1, 260);
		const studio = createStudioRenderer(container, scene, { maxPixelRatio: 2 });
		const { renderer, isSoftwareGl } = studio;
		const arena = buildOpenTestArena(scene, renderer, isSoftwareGl);
		const vfx = new MovementVfxSystem(scene);
		const playerHolder = new Group();
		const playerPos = new Vector3(0, 0, 0);
		playerHolder.position.copy(playerPos);
		scene.add(playerHolder);
		const contactShadow = new Mesh(new CircleGeometry(.46, 20), new MeshBasicMaterial({
			color: "#03050a",
			transparent: true,
			opacity: .42,
			depthWrite: false
		}));
		contactShadow.rotation.x = -Math.PI / 2;
		contactShadow.position.set(0, .02, 0);
		scene.add(contactShadow);
		let animator = null;
		let loadedAsset = null;
		let playerYaw = Math.PI;
		let verticalVel = 0;
		let isGrounded = true;
		let coyoteTimer = 0;
		let jumpsRemaining = 2;
		let currentSpeed = 0;
		let lastReportedState = "idle";
		let lastReportedContext = "explore";
		let lastPrompt = null;
		let lastNearbyLootKey = "";
		let lastKmhReported = -1;
		let lastCrouchReported = false;
		let lastProneReported = false;
		let lastBlockReported = false;
		let isCrouching = false;
		let isProne = false;
		let isSitting = false;
		let isDriving = false;
		let isClimbing = false;
		let isHanging = false;
		let isSwimming = false;
		let isDiving = false;
		let activeClimbWallIdx = -1;
		let climbCooldown = 0;
		let hangEdgeCooldown = 0;
		let wasInWater = false;
		let waterDepthY = 0;
		let actionState = null;
		let actionTimer = 0;
		let actionDuration = .5;
		let actionStartSpeed = 0;
		let actionEndSpeed = 0;
		let actionPreserveYaw = false;
		const actionDir = new Vector3(0, 0, 1);
		let actionSpeed = 0;
		let attackCombo = 0;
		let attackResetTimer = 0;
		let swimRippleTimer = 0;
		let slideDustTimer = 0;
		let radarAccum = 0;
		let timeSec = 0;
		let isPlunging = false;
		let plungeTrailTimer = 0;
		const plungeHorizVel = new Vector3();
		let plungeHasTarget = false;
		let plungeGravity = 52;
		let cameraShakeTimer = 0;
		let lastAirborneReported = false;
		const smoothedCamPos = new Vector3(0, 2.9, 5.6);
		const smoothedFocus = new Vector3(0, 1.38, 0);
		const drawMiniRadar = () => {
			const cvs = radarCanvasRef.current;
			if (!cvs) return;
			const ctx = cvs.getContext("2d");
			if (!ctx) return;
			const w = cvs.width;
			const h = cvs.height;
			const cx = w * .5;
			const cy = h * .5;
			const scale = w * .44 / 22;
			ctx.clearRect(0, 0, w, h);
			ctx.save();
			ctx.beginPath();
			ctx.arc(cx, cy, cx - 1, 0, Math.PI * 2);
			ctx.clip();
			ctx.fillStyle = "#060a14";
			ctx.fillRect(0, 0, w, h);
			ctx.strokeStyle = "rgba(212, 175, 55, 0.22)";
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.arc(cx, cy, cx * .48, 0, Math.PI * 2);
			ctx.stroke();
			const cYaw = camYawRef.current;
			const cosC = Math.cos(cYaw);
			const sinC = Math.sin(cYaw);
			const toRadar = (wx, wz) => {
				const dx = wx - playerPos.x;
				const dz = wz - playerPos.z;
				const rx = dx * cosC - dz * sinC;
				const rz = dx * sinC + dz * cosC;
				return [cx + rx * scale, cy + rz * scale];
			};
			const [px1, pz1] = toRadar((arena.waterPool.minX + arena.waterPool.maxX) * .5, (arena.waterPool.minZ + arena.waterPool.maxZ) * .5);
			ctx.fillStyle = "rgba(56, 189, 248, 0.55)";
			ctx.fillRect(px1 - 6, pz1 - 5, 12, 10);
			const cw = arena.climbWalls[0];
			if (cw) {
				const [wx, wz] = toRadar(cw.faceX, (cw.minZ + cw.maxZ) * .5);
				ctx.fillStyle = "#10b981";
				ctx.beginPath();
				ctx.arc(wx, wz, 3, 0, Math.PI * 2);
				ctx.fill();
			}
			const [chx, chz] = toRadar(arena.chest.interactPos.x, arena.chest.interactPos.z);
			ctx.fillStyle = "#38bdf8";
			ctx.fillRect(chx - 2, chz - 2, 4, 4);
			const [drx, drz] = toRadar(arena.door.interactPos.x, arena.door.interactPos.z);
			ctx.fillStyle = "#d4af37";
			ctx.fillRect(drx - 2, drz - 2, 4, 4);
			const [crx, crz] = toRadar(arena.car.position.x, arena.car.position.z);
			ctx.fillStyle = "#f5d77f";
			ctx.beginPath();
			ctx.arc(crx, crz, 3.6, 0, Math.PI * 2);
			ctx.fill();
			if (arena.enemy.alive) {
				const [ex, ez] = toRadar(arena.enemy.position.x, arena.enemy.position.z);
				ctx.fillStyle = "#ef4444";
				ctx.beginPath();
				ctx.arc(ex, ez, 3.4, 0, Math.PI * 2);
				ctx.fill();
			}
			const relYaw = playerYaw - cYaw;
			ctx.save();
			ctx.translate(cx, cy);
			ctx.rotate(-relYaw + Math.PI);
			ctx.fillStyle = "#ffffff";
			ctx.beginPath();
			ctx.moveTo(0, -5.5);
			ctx.lineTo(3.8, 4.2);
			ctx.lineTo(0, 2.2);
			ctx.lineTo(-3.8, 4.2);
			ctx.closePath();
			ctx.fill();
			ctx.restore();
			ctx.restore();
		};
		loadCharacterModel(character).then((asset) => {
			if (disposed) {
				asset.clothSim?.dispose();
				disposeObject3D(asset.root);
				return;
			}
			loadedAsset = asset;
			loadedAssetRef.current = asset;
			attachWeaponToRig(asset, weaponModeRef.current);
			playerHolder.add(asset.root);
			if (asset.clothWorldGroup) scene.add(asset.clothWorldGroup);
			playerHolder.rotation.y = playerYaw;
			animator = new CharacterAnimator(asset);
			animator.setState("idle");
			animator.update(.016, 0, 0);
			camera.position.copy(smoothedCamPos);
			camera.lookAt(smoothedFocus);
			arena.update(playerPos, .016, 0);
			drawMiniRadar();
			renderer.render(scene, camera);
			requestAnimationFrame(() => {
				requestAnimationFrame(() => {
					if (!disposed) setIsLoading(false);
				});
			});
		}).catch(() => {
			if (!disposed) setIsLoading(false);
		});
		const handleResize = () => {
			if (!container) return;
			const w = Math.max(container.clientWidth, 1);
			const h = Math.max(container.clientHeight, 1);
			camera.fov = w < h ? 56 : 50;
			camera.aspect = w / h;
			camera.updateProjectionMatrix();
			renderer.setSize(w, h, false);
		};
		window.addEventListener("resize", handleResize);
		const resizeObs = typeof ResizeObserver !== "undefined" ? new ResizeObserver(handleResize) : null;
		resizeObs?.observe(container);
		const handleWheel = (e) => {
			e.preventDefault();
			camDistanceRef.current = MathUtils.clamp(camDistanceRef.current + e.deltaY * .004, 2.8, 11);
		};
		renderer.domElement.addEventListener("wheel", handleWheel, { passive: false });
		let frameId = 0;
		let timerId = 0;
		let lastTimeMs = performance.now();
		const startOneShot = (state, duration, dirX, dirZ, speed, endSpeed = speed, preserveYaw = false) => {
			actionState = state;
			actionDuration = Math.max(duration, .05);
			actionTimer = duration;
			actionDir.set(dirX, 0, dirZ);
			if (actionDir.lengthSq() > .001) actionDir.normalize();
			else actionDir.set(Math.sin(playerYaw), 0, Math.cos(playerYaw));
			actionStartSpeed = speed;
			actionEndSpeed = endSpeed;
			actionSpeed = speed;
			actionPreserveYaw = preserveYaw;
			animator?.setState(state);
			animator?.resetActionTime();
		};
		const tick = () => {
			if (disposed) return;
			const nowMs = performance.now();
			const dt = Math.min(Math.max((nowMs - lastTimeMs) * .001, 0), .05);
			lastTimeMs = nowMs;
			timeSec += dt;
			if (hornFlashTimerRef.current > 0) hornFlashTimerRef.current = Math.max(0, hornFlashTimerRef.current - dt);
			if (climbCooldown > 0) climbCooldown = Math.max(0, climbCooldown - dt);
			if (hangEdgeCooldown > 0) hangEdgeCooldown = Math.max(0, hangEdgeCooldown - dt);
			if (speedBuffTimerRef.current > 0) speedBuffTimerRef.current = Math.max(0, speedBuffTimerRef.current - dt);
			if (jumpBuffTimerRef.current > 0) jumpBuffTimerRef.current = Math.max(0, jumpBuffTimerRef.current - dt);
			if (shieldBuffTimerRef.current > 0) shieldBuffTimerRef.current = Math.max(0, shieldBuffTimerRef.current - dt);
			if (resetPlayerTriggerRef.current) {
				resetPlayerTriggerRef.current = false;
				playerPos.set(0, 0, 0);
				playerYaw = Math.PI;
				playerHolder.rotation.y = playerYaw;
				verticalVel = 0;
				currentSpeed = 0;
				jumpsRemaining = 2;
				coyoteTimer = 0;
				attackCombo = 0;
				attackResetTimer = 0;
				isGrounded = true;
				isCrouching = false;
				isProne = false;
				isSitting = false;
				isDriving = false;
				isClimbing = false;
				isHanging = false;
				isSwimming = false;
				isDiving = false;
				activeClimbWallIdx = -1;
				climbCooldown = 0;
				hangEdgeCooldown = 0;
				wasInWater = false;
				lastReportedContext = "explore";
				setHudContext("explore");
				actionState = null;
				actionTimer = 0;
				isPlunging = false;
				plungeHasTarget = false;
				cameraShakeTimer = 0;
				bufferedActionRef.current = null;
				speedBuffTimerRef.current = 0;
				jumpBuffTimerRef.current = 0;
				shieldBuffTimerRef.current = 0;
				setActiveBuffLabel(null);
				clearAllControlPointers();
				joystickVecRef.current = {
					x: 0,
					y: 0
				};
				joystickActiveRef.current = false;
				setKnobOffset({
					x: 0,
					y: 0
				});
				keysRef.current = {};
				camYawRef.current = 0;
				camPitchRef.current = .32;
				arena.resetProps();
				setInventoryItems([]);
				setNearbyLootUi([]);
				lastNearbyLootKey = "";
				pushAppNotification({
					kind: "info",
					titleAr: "تمت إعادة ضبط الساحة",
					titleEn: "Arena Reset",
					bodyAr: "تمت إعادة الشخصية والعناصر إلى نقطة البداية.",
					bodyEn: "Character and props returned to spawn.",
					route: "character_test_arena"
				});
			}
			const keys = keysRef.current;
			let inputX = joystickVecRef.current.x;
			let inputY = joystickVecRef.current.y;
			if (keys["KeyW"] || keys["ArrowUp"]) inputY += 1;
			if (keys["KeyS"] || keys["ArrowDown"]) inputY -= 1;
			if (keys["KeyD"] || keys["ArrowRight"]) inputX += 1;
			if (keys["KeyA"] || keys["ArrowLeft"]) inputX -= 1;
			let inputLen = Math.hypot(inputX, inputY);
			if (inputLen > 1) {
				inputX /= inputLen;
				inputY /= inputLen;
				inputLen = 1;
			}
			const camYaw = camYawRef.current;
			_forward.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
			_right.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
			_moveVec.set(0, 0, 0);
			if (inputLen > .08) _moveVec.addScaledVector(_forward, inputY).addScaledVector(_right, inputX).normalize();
			let nearPrompt = null;
			if (isDriving) nearPrompt = "car_exit";
			else if (isSitting) nearPrompt = "stand";
			else if (!isClimbing && !isHanging && !isSwimming) {
				const dCar = playerPos.distanceTo(arena.car.position);
				const dChair = playerPos.distanceTo(arena.chair.interactPos);
				const dDoor = playerPos.distanceTo(arena.door.interactPos);
				if (dCar < 3) nearPrompt = "car_enter";
				else if (dChair < 2) nearPrompt = "chair";
				else if (dDoor < 2.5) nearPrompt = "door";
			}
			if (nearPrompt !== lastPrompt) {
				lastPrompt = nearPrompt;
				setInteractPrompt(nearPrompt);
			}
			if (pickLootIdRef.current) {
				const targetId = pickLootIdRef.current;
				pickLootIdRef.current = null;
				const found = arena.lootItems.find((li) => li.id === targetId && !li.collected);
				if (found) {
					found.collected = true;
					found.mesh.visible = false;
					if (targetId === "loot_chest_core" && !arena.chest.isOpen) arena.chest.open();
					const dx = found.position.x - playerPos.x;
					const dz = found.position.z - playerPos.z;
					if (dx * dx + dz * dz > .01) {
						playerYaw = Math.atan2(dx, dz);
						playerHolder.rotation.y = playerYaw;
					}
					vfx.spawnLootBurst(found.position);
					playPickupSound();
					if (isGrounded && !isSwimming && !isClimbing && !isDriving) startOneShot("pickup_loot", .45, 0, 0, 0, 0, true);
					setInventoryItems((prev) => {
						const idx = prev.findIndex((p) => p.id === found.id);
						if (idx >= 0) return prev.map((p, i) => i === idx ? {
							...p,
							count: p.count + 1
						} : p);
						return [...prev, {
							id: found.id,
							nameAr: found.nameAr,
							categoryAr: found.categoryAr,
							rarity: found.rarity,
							count: 1
						}];
					});
					showNotice(`تمت إضافة "${found.nameAr}" إلى المخزون`);
				}
			}
			const nearbyMatches = [];
			if (!isDriving) for (const li of arena.lootItems) {
				if (li.collected) continue;
				if (playerPos.distanceTo(li.position) <= 3.4) nearbyMatches.push({
					id: li.id,
					nameAr: li.nameAr,
					categoryAr: li.categoryAr,
					rarity: li.rarity
				});
			}
			const nextLootKey = nearbyMatches.map((m) => m.id).join("|");
			if (nextLootKey !== lastNearbyLootKey) {
				lastNearbyLootKey = nextLootKey;
				setNearbyLootUi(nearbyMatches);
			}
			if (interactQueuedRef.current) {
				interactQueuedRef.current = false;
				if (nearPrompt === "car_exit") {
					isDriving = false;
					arena.car.occupied = false;
					arena.car.speed = 0;
					clearAllControlPointers();
					joystickVecRef.current = {
						x: 0,
						y: 0
					};
					joystickActiveRef.current = false;
					setKnobOffset({
						x: 0,
						y: 0
					});
					keysRef.current = {};
					playerPos.set(arena.car.position.x + Math.cos(arena.car.yaw) * 1.9, 0, arena.car.position.z - Math.sin(arena.car.yaw) * 1.9);
					arena.resolveHorizontalCollision(playerPos, .38);
					isGrounded = true;
					verticalVel = 0;
				} else if (nearPrompt === "car_enter") {
					isDriving = true;
					isSitting = false;
					isCrouching = false;
					isProne = false;
					isClimbing = false;
					isHanging = false;
					clearAllControlPointers();
					arena.car.occupied = true;
				} else if (nearPrompt === "stand") {
					isSitting = false;
					playerPos.set(arena.chair.seatPos.x + Math.sin(arena.chair.facingYaw) * .72, 0, arena.chair.seatPos.z + Math.cos(arena.chair.facingYaw) * .72);
				} else if (nearPrompt === "chair") {
					isSitting = true;
					isCrouching = false;
					isProne = false;
					playerPos.copy(arena.chair.seatPos);
					playerYaw = arena.chair.facingYaw;
					playerHolder.rotation.y = playerYaw;
					currentSpeed = 0;
				} else if (nearPrompt === "door") {
					playDoorSound(arena.door.toggle());
					const dx = arena.door.interactPos.x - playerPos.x;
					const dz = arena.door.interactPos.z - playerPos.z;
					playerYaw = Math.atan2(dx, dz);
					playerHolder.rotation.y = playerYaw;
					startOneShot("open_door", .68, 0, 0, 0, 0, true);
				}
			}
			if (attackResetTimer > 0) {
				attackResetTimer = Math.max(0, attackResetTimer - dt);
				if (attackResetTimer === 0) attackCombo = 0;
			}
			if (isDriving) {
				const keyThrottle = (keys["KeyW"] || keys["ArrowUp"] ? 1 : 0) - (keys["KeyS"] || keys["ArrowDown"] ? 1 : 0);
				const keySteer = (keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0) - (keys["KeyD"] || keys["ArrowRight"] ? 1 : 0);
				const throttle = keyThrottle + joystickVecRef.current.y + carThrottleRef.current;
				const steer = keySteer - joystickVecRef.current.x + carSteerRef.current;
				const clampedThrottle = MathUtils.clamp(throttle, -1, 1);
				const clampedSteer = MathUtils.clamp(steer, -1, 1);
				const carMax = keys["ShiftLeft"] || keys["ShiftRight"] || Math.abs(clampedThrottle) > .9 ? 18.5 : 13.5;
				const tgtCarSpeed = clampedThrottle * (clampedThrottle >= 0 ? carMax : 7);
				arena.car.speed = MathUtils.damp(arena.car.speed, tgtCarSpeed, 4.5, dt);
				arena.car.steerAngle = MathUtils.damp(arena.car.steerAngle, clampedSteer * .45, 9, dt);
				if (Math.abs(arena.car.speed) > .2) {
					const turnDir = arena.car.speed >= 0 ? 1 : -1;
					arena.car.yaw += arena.car.steerAngle * 2.8 * turnDir * dt;
				}
				arena.car.position.x += Math.sin(arena.car.yaw) * arena.car.speed * dt;
				arena.car.position.z += Math.cos(arena.car.yaw) * arena.car.speed * dt;
				arena.resolveHorizontalCollision(arena.car.position, 1.35, false);
				const sx = -.42;
				const sz = -.05;
				const cosY = Math.cos(arena.car.yaw);
				const sinY = Math.sin(arena.car.yaw);
				playerPos.set(arena.car.position.x + sx * cosY + sz * sinY, .3, arena.car.position.z - sx * sinY + sz * cosY);
				playerYaw = arena.car.yaw;
				playerHolder.position.copy(playerPos);
				playerHolder.rotation.y = playerYaw;
				contactShadow.visible = false;
				animator?.setState("drive_car");
				animator?.update(dt, 0, 0);
				vfx.setShieldActive(false);
				vfx.update(dt, playerPos, playerYaw, Math.abs(arena.car.speed) > 13.5);
			} else {
				contactShadow.visible = true;
				if (isSitting && inputLen > .25) {
					isSitting = false;
					playerPos.set(arena.chair.seatPos.x + Math.sin(arena.chair.facingYaw) * .72, 0, arena.chair.seatPos.z + Math.cos(arena.chair.facingYaw) * .72);
				}
				const shiftHeld = Boolean(keys["ShiftLeft"] || keys["ShiftRight"]);
				const joyMag = joystickActiveRef.current ? inputLen : 0;
				const activeSpeedMode = speedModeRef.current;
				const joyAnalogSprint = activeSpeedMode === "integrated" && joystickActiveRef.current && joyMag >= .74;
				const facingX = Math.sin(playerYaw);
				const facingZ = Math.cos(playerYaw);
				if (actionState === null && bufferedActionRef.current) {
					const buf = bufferedActionRef.current;
					bufferedActionRef.current = null;
					if (timeSec <= buf.until) {
						if (buf.kind === "roll") rollQueuedRef.current = true;
						else if (buf.kind === "slide") slideQueuedRef.current = true;
						else if (buf.kind === "dodge") dodgeQueuedRef.current = true;
						else if (buf.kind === "attack") attackQueuedRef.current = true;
					}
				}
				if (flipQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming) {
					const flip = flipQueuedRef.current;
					flipQueuedRef.current = null;
					isCrouching = false;
					isProne = false;
					if (isGrounded || jumpsRemaining > 0) {
						if (isGrounded) {
							verticalVel = jumpBuffTimerRef.current > 0 ? 11.4 : 9.6;
							isGrounded = false;
							jumpsRemaining = 1;
							playJumpSound(false);
						} else {
							verticalVel = Math.max(verticalVel, 8.8);
							jumpsRemaining -= 1;
							playJumpSound(true);
						}
						if (flip === "backflip") startOneShot("backflip", .48, -facingX, -facingZ, 4.9, 3.8, true);
						else {
							const dirX = inputLen > .1 ? _moveVec.x : facingX;
							const dirZ = inputLen > .1 ? _moveVec.z : facingZ;
							startOneShot("front_flip", .48, dirX, dirZ, 5.4, 4.2, false);
						}
						vfx.spawnDoubleJump(playerPos);
					}
				} else flipQueuedRef.current = null;
				if (rollQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming) {
					rollQueuedRef.current = false;
					if (actionState === null) {
						isProne = false;
						const dirX = inputLen > .1 ? _moveVec.x : facingX;
						const dirZ = inputLen > .1 ? _moveVec.z : facingZ;
						startOneShot("roll", .54, dirX, dirZ, 8.6, 2.4, false);
						vfx.spawnDustPuff(playerPos);
					} else bufferedActionRef.current = {
						kind: "roll",
						until: timeSec + .16
					};
				} else rollQueuedRef.current = false;
				if ((slideQueuedRef.current || crouchOrSlideKeyRef.current && currentSpeed > 5) && !isSitting && !isClimbing && !isHanging && !isSwimming) {
					slideQueuedRef.current = false;
					crouchOrSlideKeyRef.current = false;
					if (actionState === null) {
						isProne = false;
						const dirX = inputLen > .1 ? _moveVec.x : facingX;
						const dirZ = inputLen > .1 ? _moveVec.z : facingZ;
						startOneShot("slide", .62, dirX, dirZ, 11.4, 1.6, false);
						vfx.spawnDustPuff(playerPos);
					} else bufferedActionRef.current = {
						kind: "slide",
						until: timeSec + .16
					};
				} else slideQueuedRef.current = false;
				if ((crouchToggleQueuedRef.current || crouchOrSlideKeyRef.current) && !isSitting && !isClimbing && !isHanging) {
					crouchToggleQueuedRef.current = false;
					crouchOrSlideKeyRef.current = false;
					if (isSwimming) isDiving = !isDiving;
					else {
						isProne = false;
						isCrouching = !isCrouching;
					}
				} else {
					crouchToggleQueuedRef.current = false;
					crouchOrSlideKeyRef.current = false;
				}
				if (proneQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming && isGrounded) {
					proneQueuedRef.current = false;
					isCrouching = false;
					isProne = !isProne;
				} else proneQueuedRef.current = false;
				if (dodgeQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming) {
					dodgeQueuedRef.current = false;
					if (actionState === null || actionState === "attack") {
						isProne = false;
						isCrouching = false;
						_tmpVec.set(0, 0, 0).addScaledVector(_forward, dodgeVecRef.current.y).addScaledVector(_right, dodgeVecRef.current.x);
						if (_tmpVec.lengthSq() < .01) _tmpVec.set(-facingX, 0, -facingZ);
						_tmpVec.normalize();
						startOneShot("dodge", .3, _tmpVec.x, _tmpVec.z, 13.8, 4.5, dodgeVecRef.current.y < -.5);
						vfx.spawnDustPuff(playerPos);
					} else bufferedActionRef.current = {
						kind: "dodge",
						until: timeSec + .16
					};
				} else dodgeQueuedRef.current = false;
				if (attackQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming) {
					attackQueuedRef.current = false;
					if (!isGrounded && !isPlunging && playerPos.y - arena.getGroundHeight(playerPos.x, playerPos.z, playerPos.y) > .35) {
						isProne = false;
						isCrouching = false;
						isPlunging = true;
						actionState = null;
						actionTimer = 0;
						plungeTrailTimer = 0;
						const trailColor = weaponModeRef.current === "red" ? "#ef4444" : "#38bdf8";
						const dx = arena.enemy.position.x - playerPos.x;
						const dz = arena.enemy.position.z - playerPos.z;
						const distXZ = Math.hypot(dx, dz);
						if (arena.enemy.alive && distXZ <= 11 && distXZ > .05) {
							plungeHasTarget = true;
							playerYaw = Math.atan2(dx, dz);
							playerHolder.rotation.y = playerYaw;
							const flightT = MathUtils.clamp(distXZ / 16.5, .2, .34);
							plungeGravity = 24;
							const targetY = arena.enemy.position.y + .35;
							plungeHorizVel.set(dx / flightT, 0, dz / flightT);
							verticalVel = (targetY - playerPos.y + .5 * plungeGravity * flightT * flightT) / flightT;
						} else {
							plungeHasTarget = false;
							plungeGravity = 52;
							const diveX = inputLen > .1 ? _moveVec.x : facingX;
							const diveZ = inputLen > .1 ? _moveVec.z : facingZ;
							playerYaw = Math.atan2(diveX, diveZ);
							playerHolder.rotation.y = playerYaw;
							plungeHorizVel.set(diveX * 6.4, 0, diveZ * 6.4);
							verticalVel = -18.5;
						}
						vfx.spawnPlungeTrail(playerPos, trailColor);
						playPlungeLaunchSound();
						animator?.setState("plunge_attack");
					} else if (isGrounded && (actionState === null || actionTimer < .11)) {
						isProne = false;
						isCrouching = false;
						if (inputLen > .1) {
							playerYaw = Math.atan2(_moveVec.x, _moveVec.z);
							playerHolder.rotation.y = playerYaw;
						}
						animator?.setAttackComboStep(attackCombo);
						const wm = weaponModeRef.current;
						const slashColor = wm === "red" ? "#ef4444" : wm === "blue" ? "#38bdf8" : wm === "dual" ? attackCombo % 2 === 0 ? "#38bdf8" : "#ef4444" : "#f5d77f";
						vfx.spawnSlash(playerPos, playerYaw, attackCombo, slashColor);
						playAttackSound(attackCombo);
						startOneShot("attack", .38, Math.sin(playerYaw), Math.cos(playerYaw), 3.4, .8);
						if (arena.enemy.alive) {
							if (Math.hypot(arena.enemy.position.x - playerPos.x, arena.enemy.position.z - playerPos.z) <= 2.9) {
								const dmg = attackCombo === 2 ? 28 : 20;
								const res = arena.enemy.hit(dmg, false);
								if (res.damaged) {
									vfx.spawnRing(new Vector3(arena.enemy.position.x, 1.25, arena.enemy.position.z), slashColor, .35, 1.6, .32, .4);
									showNotice(res.defeated ? "تم القضاء على خصم التدريب!" : `ضربة سيف! -${dmg}`);
									cameraShakeTimer = .08;
								}
							}
						}
						attackCombo = (attackCombo + 1) % 3;
						attackResetTimer = 1.1;
					} else if (!isPlunging) bufferedActionRef.current = {
						kind: "attack",
						until: timeSec + .16
					};
				} else attackQueuedRef.current = false;
				const isBlocking = (blockHeldRef.current || shieldBuffTimerRef.current > 0) && !isSitting && !isClimbing && !isHanging && !isSwimming && actionState === null;
				vfx.setShieldActive(isBlocking);
				const wp = arena.waterPool;
				const insidePoolXZ = playerPos.x >= wp.minX + .18 && playerPos.x <= wp.maxX - .18 && playerPos.z >= wp.minZ + .18 && playerPos.z <= wp.maxZ - .18;
				if (insidePoolXZ && playerPos.y <= wp.surfaceY + .18 && !isSitting) {
					if (!wasInWater) {
						vfx.spawnWaterSplash(playerPos, wp.surfaceY);
						actionState = null;
						actionTimer = 0;
						isPlunging = false;
						plungeHasTarget = false;
						plungeHorizVel.set(0, 0, 0);
						waterDepthY = Math.min(playerPos.y, wp.surfaceY - .56);
					}
					isSwimming = true;
					wasInWater = true;
					isGrounded = false;
					jumpsRemaining = 2;
					isCrouching = false;
					isProne = false;
				} else if (!insidePoolXZ) {
					isSwimming = false;
					isDiving = false;
					wasInWater = false;
				}
				if (!isClimbing && !isHanging && !isSwimming && !isSitting && activeClimbWallIdx === -1 && climbCooldown <= 0) for (let i = 0; i < arena.climbWalls.length; i++) {
					const w = arena.climbWalls[i];
					const nearFace = Math.abs(playerPos.x - (w.faceX + .4 * w.normalX)) < .46;
					const inZ = playerPos.z >= w.minZ && playerPos.z <= w.maxZ;
					const movingIntoWall = _moveVec.x * -w.normalX + _moveVec.z * -w.normalZ > .16;
					if (nearFace && inZ && playerPos.y < w.topY - .6 && movingIntoWall) {
						isClimbing = true;
						activeClimbWallIdx = i;
						isGrounded = false;
						verticalVel = 0;
						isCrouching = false;
						isProne = false;
						actionState = null;
						playerPos.x = w.faceX + .4 * w.normalX;
						playerYaw = Math.atan2(-w.normalX, -w.normalZ);
						playerHolder.rotation.y = playerYaw;
						break;
					}
				}
				else if (!isClimbing && !isHanging) activeClimbWallIdx = -1;
				if (isClimbing || isHanging) {
					const w = arena.climbWalls[Math.max(0, activeClimbWallIdx)];
					playerPos.x = w.faceX + .4 * w.normalX;
					playerYaw = Math.atan2(-w.normalX, -w.normalZ);
					playerHolder.rotation.y = playerYaw;
					const upInput = MathUtils.clamp((keys["KeyW"] || keys["ArrowUp"] ? 1 : 0) - (keys["KeyS"] || keys["ArrowDown"] ? 1 : 0) + joystickVecRef.current.y, -1, 1);
					const sideInput = MathUtils.clamp((keys["KeyD"] || keys["ArrowRight"] ? 1 : 0) - (keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0) + joystickVecRef.current.x, -1, 1);
					if (isHanging) {
						playerPos.y = w.topY - 1.35;
						if (hangEdgeCooldown <= 0 && upInput > .25) {
							isHanging = false;
							isClimbing = false;
							activeClimbWallIdx = -1;
							climbCooldown = .55;
							playerPos.x = w.ledgeX;
							playerPos.y = w.topY;
							isGrounded = true;
							verticalVel = 0;
						} else if (upInput < -.2) {
							isHanging = false;
							isClimbing = true;
						}
					} else {
						playerPos.y += upInput * 3.1 * dt;
						playerPos.z = MathUtils.clamp(playerPos.z - sideInput * 2.1 * dt, w.minZ, w.maxZ);
						if (playerPos.y >= w.topY - 1.35 && upInput > .1) {
							playerPos.y = w.topY - 1.35;
							isClimbing = false;
							isHanging = true;
							hangEdgeCooldown = .26;
						} else if (playerPos.y <= 0 && upInput < -.1) {
							playerPos.y = 0;
							isClimbing = false;
							activeClimbWallIdx = -1;
							climbCooldown = .45;
							isGrounded = true;
						}
					}
					if (jumpQueuedRef.current) {
						jumpQueuedRef.current = false;
						const wasHanging = isHanging;
						isClimbing = false;
						isHanging = false;
						activeClimbWallIdx = -1;
						if (wasHanging && hangEdgeCooldown <= 0) {
							climbCooldown = .55;
							playerPos.x = w.ledgeX;
							playerPos.y = w.topY;
							isGrounded = true;
							verticalVel = 0;
							playJumpSound(false);
						} else {
							climbCooldown = .45;
							playerYaw = Math.atan2(w.normalX, w.normalZ);
							playerHolder.rotation.y = playerYaw;
							verticalVel = 10.6;
							isGrounded = false;
							jumpsRemaining = 1;
							playJumpSound(false);
							startOneShot("wall_jump", .34, w.normalX, w.normalZ, 7.6, 5.2);
							vfx.spawnDustPuff(playerPos);
						}
					}
					playerHolder.position.copy(playerPos);
					playerHolder.rotation.y = playerYaw;
					const movingClimb = Math.abs(upInput) > .12 || Math.abs(sideInput) > .12;
					animator?.setMovingInStance(movingClimb);
					animator?.setState(isHanging ? "hang_edge" : "climb_wall");
					animator?.update(dt, movingClimb ? 3.2 : 0, upInput);
				} else if (isSwimming) {
					const swimSpeed = shiftHeld || joyAnalogSprint ? 5.8 : 3.6;
					if (inputLen > .08) {
						const tgtYaw = Math.atan2(_moveVec.x, _moveVec.z);
						playerYaw += shortestAngleDiff(playerYaw, tgtYaw) * Math.min(1, dt * 8);
						playerHolder.rotation.y = playerYaw;
					}
					playerPos.x += _moveVec.x * swimSpeed * dt;
					playerPos.z += _moveVec.z * swimSpeed * dt;
					arena.resolveHorizontalCollision(playerPos, .38);
					const diveStick = joystickActiveRef.current && joystickVecRef.current.y < -.68;
					const pitchDive = camPitchRef.current < -.14 && inputLen > .2;
					const keyDive = Boolean(keys["ControlLeft"] || keys["ControlRight"]);
					if (diveStick || pitchDive || keyDive) {
						isDiving = true;
						waterDepthY = Math.max(wp.floorY + .35, waterDepthY - 1.55 * dt);
					} else if (camPitchRef.current > .12 || joystickVecRef.current.y > .45) {
						waterDepthY = Math.min(wp.surfaceY - .56, waterDepthY + 1.35 * dt);
						if (waterDepthY >= wp.surfaceY - .68) isDiving = false;
					} else {
						waterDepthY = MathUtils.damp(waterDepthY, wp.surfaceY - .56, 1.4, dt);
						if (waterDepthY >= wp.surfaceY - .68) isDiving = false;
					}
					playerPos.y = MathUtils.damp(playerPos.y, waterDepthY, 10, dt);
					swimRippleTimer -= dt;
					if (swimRippleTimer <= 0 && !isDiving && inputLen > .1) {
						swimRippleTimer = .42;
						vfx.spawnRing(new Vector3(playerPos.x, wp.surfaceY + .02, playerPos.z), "#bae6fd", .25, 1.35, .55, .02);
					}
					if (jumpQueuedRef.current) {
						jumpQueuedRef.current = false;
						isSwimming = false;
						isDiving = false;
						verticalVel = 10.2;
						playerPos.y = wp.surfaceY + .12;
						vfx.spawnWaterSplash(playerPos, wp.surfaceY);
						animator?.setState("jump");
					} else {
						animator?.setMovingInStance(inputLen > .08 || isDiving);
						animator?.setState(isDiving ? "dive" : "swim");
					}
					playerHolder.position.copy(playerPos);
					playerHolder.rotation.y = playerYaw;
					animator?.update(dt, inputLen * swimSpeed, 0);
				} else if (!isSitting) {
					if (isPlunging) {
						playerPos.x += plungeHorizVel.x * dt;
						playerPos.z += plungeHorizVel.z * dt;
						if (plungeHasTarget && arena.enemy.alive) {
							const dx = arena.enemy.position.x - playerPos.x;
							const dz = arena.enemy.position.z - playerPos.z;
							if (Math.hypot(dx, dz) < .7) plungeHorizVel.multiplyScalar(.82);
						}
						plungeTrailTimer -= dt;
						if (plungeTrailTimer <= 0) {
							plungeTrailTimer = .065;
							const wm = weaponModeRef.current;
							const c = wm === "red" ? "#ef4444" : wm === "blue" ? "#38bdf8" : "#7dd3fc";
							vfx.spawnPlungeTrail(playerPos, c);
						}
					} else if (actionState !== null) {
						actionTimer -= dt;
						const prog = MathUtils.clamp(1 - actionTimer / actionDuration, 0, 1);
						actionSpeed = MathUtils.lerp(actionStartSpeed, actionEndSpeed, prog);
						if (actionState === "slide") {
							slideDustTimer -= dt;
							if (slideDustTimer <= 0) {
								slideDustTimer = .12;
								vfx.spawnDustPuff(playerPos);
							}
						}
						playerPos.x += actionDir.x * actionSpeed * dt;
						playerPos.z += actionDir.z * actionSpeed * dt;
						if (!actionPreserveYaw && actionDir.lengthSq() > .01 && actionState !== "open_door" && actionState !== "pickup_loot") {
							const tgtYaw = Math.atan2(actionDir.x, actionDir.z);
							playerYaw += shortestAngleDiff(playerYaw, tgtYaw) * Math.min(1, dt * 16);
							playerHolder.rotation.y = playerYaw;
						}
						if (actionTimer <= 0) {
							actionState = null;
							actionTimer = 0;
							actionPreserveYaw = false;
						}
					} else {
						const speedMult = speedBuffTimerRef.current > 0 ? 1.42 : 1;
						let maxMoveSpeed = 7.4 * speedMult;
						if (isProne) maxMoveSpeed = 1.6 * speedMult;
						else if (isCrouching) maxMoveSpeed = 2.2 * speedMult;
						else if (isBlocking) maxMoveSpeed = 2.1 * speedMult;
						else if (activeSpeedMode === "walk") maxMoveSpeed = 2.6 * speedMult;
						else if (activeSpeedMode === "run") maxMoveSpeed = 7.4 * speedMult;
						else if (activeSpeedMode === "sprint") maxMoveSpeed = 12.6 * speedMult;
						else if (shiftHeld || joyAnalogSprint) maxMoveSpeed = 12.6 * speedMult;
						else if (joystickActiveRef.current && inputLen < .42) maxMoveSpeed = 2.6 * speedMult;
						else maxMoveSpeed = 7.4 * speedMult;
						const tgtSpeed = inputLen > .08 ? maxMoveSpeed : 0;
						currentSpeed = MathUtils.damp(currentSpeed, tgtSpeed, 15, dt);
						if (inputLen > .08) {
							const tgtYaw = Math.atan2(_moveVec.x, _moveVec.z);
							playerYaw += shortestAngleDiff(playerYaw, tgtYaw) * Math.min(1, dt * 12);
							playerHolder.rotation.y = playerYaw;
						}
						playerPos.x += _moveVec.x * currentSpeed * dt;
						playerPos.z += _moveVec.z * currentSpeed * dt;
					}
					arena.resolveHorizontalCollision(playerPos, .38);
					const r = Math.hypot(playerPos.x, playerPos.z);
					if (r > arena.arenaRadius) {
						const s = arena.arenaRadius / r;
						playerPos.x *= s;
						playerPos.z *= s;
					}
					if (isGrounded) {
						coyoteTimer = .12;
						jumpsRemaining = 2;
					} else coyoteTimer = Math.max(0, coyoteTimer - dt);
					if (jumpQueuedRef.current) {
						jumpQueuedRef.current = false;
						const db = arena.divingBoard;
						const onDivingBoard = playerPos.x >= db.minX && playerPos.x <= db.maxX && playerPos.z >= db.minZ && playerPos.z <= db.maxZ && Math.abs(playerPos.y - db.topY) < .25;
						const jumpMult = jumpBuffTimerRef.current > 0 ? 1.28 : 1;
						if (coyoteTimer > 0 && onDivingBoard) {
							verticalVel = 6.2;
							isGrounded = false;
							coyoteTimer = 0;
							jumpsRemaining = 0;
							playJumpSound(false);
							startOneShot("dive", .78, -1, 0, 5.4, 5);
						} else if (coyoteTimer > 0) {
							verticalVel = 11.4 * jumpMult;
							isGrounded = false;
							coyoteTimer = 0;
							jumpsRemaining = 1;
							isCrouching = false;
							isProne = false;
							playJumpSound(false);
							animator?.setState("jump");
						} else if (jumpsRemaining > 0) {
							verticalVel = 11.2 * jumpMult;
							jumpsRemaining -= 1;
							playJumpSound(true);
							vfx.spawnDoubleJump(playerPos);
							startOneShot("double_jump", .4, _moveVec.x, _moveVec.z, Math.max(currentSpeed, 3.6), Math.max(currentSpeed, 3));
						}
					}
					const wasGrounded = isGrounded;
					const groundY = arena.getGroundHeight(playerPos.x, playerPos.z, playerPos.y);
					verticalVel -= (isPlunging ? plungeGravity : 39.5) * dt;
					playerPos.y += verticalVel * dt;
					const enemyDistXZ = Math.hypot(arena.enemy.position.x - playerPos.x, arena.enemy.position.z - playerPos.z);
					const hitEnemyMidAir = isPlunging && arena.enemy.alive && enemyDistXZ < 1.35 && playerPos.y <= groundY + 1.25;
					if (playerPos.y <= groundY || hitEnemyMidAir) {
						const impactVel = verticalVel;
						if (playerPos.y <= groundY) {
							playerPos.y = groundY;
							verticalVel = 0;
							isGrounded = true;
						}
						if (isPlunging) {
							isPlunging = false;
							plungeHasTarget = false;
							plungeHorizVel.set(0, 0, 0);
							const wm = weaponModeRef.current;
							const pColor = wm === "red" ? "#ef4444" : "#38bdf8";
							const sColor = wm === "blue" ? "#7dd3fc" : wm === "red" ? "#fb923c" : "#ef4444";
							vfx.spawnPlungeImpact(playerPos, pColor, sColor);
							playPlungeImpactSound();
							cameraShakeTimer = .24;
							if (arena.enemy.alive && enemyDistXZ <= 3.1) {
								const res = arena.enemy.hit(45, true);
								if (res.damaged) showNotice(res.defeated ? "هجوم مندفع قاضٍ! تم القضاء على الخصم!" : "هجوم مندفع ساحق! -45");
							} else showNotice("هجوم مندفع!");
							animator?.triggerLanding();
							if (!isGrounded) verticalVel = -6;
						} else if (!wasGrounded && impactVel < -4.2 && actionState === null) {
							vfx.spawnDustPuff(playerPos);
							animator?.triggerLanding();
						}
					} else if (wasGrounded && playerPos.y - groundY <= .24 && verticalVel <= 0) {
						playerPos.y = groundY;
						verticalVel = 0;
						isGrounded = true;
					} else if (playerPos.y - groundY > .08) isGrounded = false;
					playerHolder.position.copy(playerPos);
					playerHolder.rotation.y = playerYaw;
					if (animator) {
						animator.setMovingInStance(inputLen > .08);
						if (isPlunging) animator.setState("plunge_attack");
						else if (actionState !== null) animator.setState(actionState);
						else if (!isGrounded) {
							if (animator.getState() !== "double_jump") animator.setState("jump");
						} else if (isBlocking) animator.setState("block");
						else if (isProne) animator.setState("prone");
						else if (isCrouching) animator.setState("crouch");
						else if (animator.getState() !== "land") {
							if (currentSpeed > 9.4) animator.setState("sprint");
							else if (currentSpeed > 4.2) animator.setState("run");
							else if (currentSpeed > .35) animator.setState("walk");
							else animator.setState("idle");
						}
						animator.update(dt, currentSpeed, verticalVel);
					}
				} else {
					playerHolder.position.copy(playerPos);
					playerHolder.rotation.y = playerYaw;
					animator?.setState("sit");
					animator?.update(dt, 0, 0);
				}
				playerHolder.position.copy(playerPos);
				const groundBelow = arena.getGroundHeight(playerPos.x, playerPos.z, playerPos.y);
				const hAbove = Math.max(0, playerPos.y - groundBelow);
				contactShadow.position.set(playerPos.x, groundBelow + .02, playerPos.z);
				contactShadow.scale.setScalar(MathUtils.clamp(1 - hAbove * .16, .42, 1));
				const showStreaks = actionState === "dodge" || actionState === "slide" || currentSpeed > 9.5 && !isClimbing && !isSwimming;
				vfx.update(dt, playerPos, playerYaw, showStreaks);
			}
			const curState = animator?.getState() ?? "idle";
			if (curState !== lastReportedState) {
				lastReportedState = curState;
				setAnimLabel(curState);
			}
			const nextContext = isDriving ? "driving" : isClimbing || isHanging ? "climbing" : isSwimming ? "swimming" : isSitting ? "sitting" : "explore";
			if (nextContext !== lastReportedContext) {
				lastReportedContext = nextContext;
				setHudContext(nextContext);
			}
			if (isDriving) {
				const kmh = Math.round(Math.abs(arena.car.speed) * 7.2);
				if (kmh !== lastKmhReported) {
					lastKmhReported = kmh;
					setCarSpeedKmh(kmh);
				}
			} else if (lastKmhReported !== 0) {
				lastKmhReported = 0;
				setCarSpeedKmh(0);
			}
			if (isCrouching !== lastCrouchReported) {
				lastCrouchReported = isCrouching;
				setIsCrouchUi(isCrouching);
			}
			if (isProne !== lastProneReported) {
				lastProneReported = isProne;
				setIsProneUi(isProne);
			}
			const curBlocking = curState === "block";
			if (curBlocking !== lastBlockReported) {
				lastBlockReported = curBlocking;
				setIsBlockUi(curBlocking);
			}
			const nowAirborne = !isGrounded && !isSwimming && !isClimbing && !isHanging && !isSitting;
			if (nowAirborne !== lastAirborneReported) {
				lastAirborneReported = nowAirborne;
				setIsAirborneUi(nowAirborne);
			}
			const pitch = camPitchRef.current;
			const dist = isDriving ? Math.max(camDistanceRef.current, 8.6) : camDistanceRef.current;
			_camFocus.set(playerPos.x, playerPos.y + (isDriving ? 1.55 : isProne ? .65 : isCrouching || isSitting ? 1 : 1.38), playerPos.z);
			smoothedFocus.lerp(_camFocus, 1 - Math.exp(-14 * dt));
			const horizDist = Math.cos(pitch) * dist;
			const vertDist = Math.sin(pitch) * dist;
			_desiredCamPos.set(smoothedFocus.x + Math.sin(camYaw) * horizDist, Math.max(.55, smoothedFocus.y + vertDist), smoothedFocus.z + Math.cos(camYaw) * horizDist);
			arena.clampCameraRay(smoothedFocus, _desiredCamPos, .28);
			smoothedCamPos.lerp(_desiredCamPos, 1 - Math.exp(-15 * dt));
			camera.position.copy(smoothedCamPos);
			if (cameraShakeTimer > 0) {
				cameraShakeTimer = Math.max(0, cameraShakeTimer - dt);
				const amp = cameraShakeTimer * .42;
				camera.position.x += (Math.random() - .5) * amp;
				camera.position.y += (Math.random() - .5) * amp;
			}
			camera.lookAt(smoothedFocus);
			arena.update(_tmpVec.copy(playerPos), dt, timeSec);
			if (hornFlashTimerRef.current > 0) arena.car.headlightGlow.color.set("#f5d77f");
			radarAccum += dt;
			if (radarAccum >= .08) {
				radarAccum = 0;
				drawMiniRadar();
			}
			renderer.render(scene, camera);
			if (isSoftwareGl) scheduleAfterDraw(renderer, tick, (id) => {
				timerId = id;
			});
			else frameId = requestAnimationFrame(tick);
		};
		if (isSoftwareGl) tick();
		else frameId = requestAnimationFrame(tick);
		return () => {
			disposed = true;
			cancelAnimationFrame(frameId);
			clearTimeout(timerId);
			window.removeEventListener("resize", handleResize);
			renderer.domElement.removeEventListener("wheel", handleWheel);
			resizeObs?.disconnect();
			vfx.dispose();
			loadedAsset?.clothSim?.dispose();
			if (loadedAsset?.clothWorldGroup) scene.remove(loadedAsset.clothWorldGroup);
			disposeObject3D(scene);
			studio.dispose();
		};
	}, [character]);
	const downPosRef = import_react.useRef({
		x: 0,
		y: 0
	});
	const handleLookPointerDown = (e) => {
		if (lookPointerIdRef.current !== null) return;
		lookPointerIdRef.current = e.pointerId;
		lookLastRef.current = {
			x: e.clientX,
			y: e.clientY
		};
		downPosRef.current = {
			x: e.clientX,
			y: e.clientY
		};
		if (e.button === 2) blockHeldRef.current = true;
		safeSetPointerCapture(e.currentTarget, e.pointerId);
	};
	const handleLookPointerMove = (e) => {
		if (lookPointerIdRef.current !== e.pointerId) return;
		const dx = e.clientX - lookLastRef.current.x;
		const dy = e.clientY - lookLastRef.current.y;
		lookLastRef.current = {
			x: e.clientX,
			y: e.clientY
		};
		camYawRef.current -= dx * .0065;
		camPitchRef.current = MathUtils.clamp(camPitchRef.current + dy * .0052, -.35, .98);
	};
	const handleLookPointerEnd = (e) => {
		if (lookPointerIdRef.current !== e.pointerId) return;
		lookPointerIdRef.current = null;
		if (e.button === 2) blockHeldRef.current = blockPtrsRef.current.size > 0;
		else if (e.button === 0 && e.pointerType === "mouse") {
			const dx = e.clientX - downPosRef.current.x;
			const dy = e.clientY - downPosRef.current.y;
			if (dx * dx + dy * dy < 36) attackQueuedRef.current = true;
		}
		safeReleasePointerCapture(e.currentTarget, e.pointerId);
	};
	const handleLookPointerCancel = (e) => {
		if (lookPointerIdRef.current !== e.pointerId) return;
		lookPointerIdRef.current = null;
		if (e.button === 2) blockHeldRef.current = blockPtrsRef.current.size > 0;
		safeReleasePointerCapture(e.currentTarget, e.pointerId);
	};
	const updateJoystickFromEvent = (clientX, clientY) => {
		const maxR = joyMaxRadiusRef.current;
		const dx = clientX - joyOriginRef.current.x;
		const dy = clientY - joyOriginRef.current.y;
		const clamped = Math.min(Math.hypot(dx, dy), maxR);
		const angle = Math.atan2(dy, dx);
		const kx = Math.cos(angle) * clamped;
		const ky = Math.sin(angle) * clamped;
		setKnobOffset({
			x: kx,
			y: ky
		});
		const nx = kx / maxR;
		const ny = -ky / maxR;
		joystickVecRef.current = {
			x: nx,
			y: ny
		};
		const mag = Math.hypot(nx, ny);
		const nextZone = mag <= .08 ? "idle" : mag < .42 ? "walk" : mag < .74 ? "run" : "sprint";
		setJoyZone((prev) => prev === nextZone ? prev : nextZone);
		const now = performance.now();
		if (mag > .92 && lastJoyFlickRef.current.armed && now - lastJoyFlickRef.current.time < 200) {
			if (nx * lastJoyFlickRef.current.x + ny * lastJoyFlickRef.current.y > .65) {
				dodgeVecRef.current = {
					x: nx,
					y: ny
				};
				dodgeQueuedRef.current = true;
				lastJoyFlickRef.current.armed = false;
			}
		}
	};
	const handleJoyDown = (e) => {
		e.stopPropagation();
		const rect = e.currentTarget.getBoundingClientRect();
		joyPointerIdRef.current = e.pointerId;
		joystickActiveRef.current = true;
		joyOriginRef.current = {
			x: rect.left + rect.width / 2,
			y: rect.top + rect.height / 2
		};
		joyMaxRadiusRef.current = Math.max(46, Math.round(rect.width * .5 - 24));
		safeSetPointerCapture(e.currentTarget, e.pointerId);
		updateJoystickFromEvent(e.clientX, e.clientY);
	};
	const handleJoyMove = (e) => {
		if (joyPointerIdRef.current !== e.pointerId) return;
		e.stopPropagation();
		updateJoystickFromEvent(e.clientX, e.clientY);
	};
	const handleJoyEnd = (e) => {
		if (joyPointerIdRef.current !== e.pointerId) return;
		e.stopPropagation();
		const lastVec = joystickVecRef.current;
		if (Math.hypot(lastVec.x, lastVec.y) > .78) lastJoyFlickRef.current = {
			x: lastVec.x,
			y: lastVec.y,
			time: performance.now(),
			armed: true
		};
		joyPointerIdRef.current = null;
		joystickActiveRef.current = false;
		setKnobOffset({
			x: 0,
			y: 0
		});
		setJoyZone("idle");
		joystickVecRef.current = {
			x: 0,
			y: 0
		};
		safeReleasePointerCapture(e.currentTarget, e.pointerId);
	};
	const cycleCamPreset = () => {
		setCamPreset((prev) => prev === "mid" ? "far" : prev === "far" ? "near" : "mid");
	};
	const cycleSpeedMode = () => {
		setSpeedMode((prev) => {
			return SPEED_MODE_ORDER[(SPEED_MODE_ORDER.indexOf(prev) + 1) % SPEED_MODE_ORDER.length];
		});
	};
	const cycleWeaponMode = () => {
		setWeaponMode((prev) => {
			return WEAPON_MODE_ORDER[(WEAPON_MODE_ORDER.indexOf(prev) + 1) % WEAPON_MODE_ORDER.length];
		});
	};
	const interactIcon = (() => {
		switch (interactPrompt) {
			case "car_enter": return /* @__PURE__ */ import_jsx_runtime.jsx(IconCarEnter, { className: "h-4 w-4 text-[#f5d77f]" });
			case "car_exit": return /* @__PURE__ */ import_jsx_runtime.jsx(IconCarExit, { className: "h-4 w-4 text-[#f5d77f]" });
			case "door": return /* @__PURE__ */ import_jsx_runtime.jsx(IconDoorOpen, { className: "h-4 w-4 text-[#f5d77f]" });
			case "chair": return /* @__PURE__ */ import_jsx_runtime.jsx(IconSit, { className: "h-4 w-4 text-[#f5d77f]" });
			default: return /* @__PURE__ */ import_jsx_runtime.jsx(IconInteractHand, { className: "h-4 w-4 text-[#f5d77f]" });
		}
	})();
	const totalInvCount = inventoryItems.reduce((sum, item) => sum + item.count, 0);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "fixed inset-0 z-50 select-none overflow-hidden bg-[#05070d] text-white",
		onContextMenu: (e) => e.preventDefault(),
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "absolute inset-0 touch-none",
				onPointerDown: handleLookPointerDown,
				onPointerMove: handleLookPointerMove,
				onPointerUp: handleLookPointerEnd,
				onPointerCancel: handleLookPointerCancel,
				children: /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					ref: containerRef,
					className: "h-full w-full"
				})
			}),
			isLoading && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#05070d]",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "font-display-karins karins-title-glow text-4xl font-extrabold tracking-[0.2em]",
					children: "KARINS"
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
					className: "text-sm font-medium text-[#f5d77f]",
					children: [
						"جاري تجهيز الساحة (",
						character.nameAr,
						")..."
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("header", {
				dir: "ltr",
				className: "safe-hud-padding pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "pointer-events-auto flex items-center gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#d4af37]/75 bg-[#05070d]/90 shadow-[0_0_16px_rgba(212,175,55,0.2)] sm:h-14 sm:w-14",
						children: /* @__PURE__ */ import_jsx_runtime.jsx("canvas", {
							ref: radarCanvasRef,
							width: 56,
							height: 56,
							"aria-label": "خريطة الساحة المصغرة",
							className: "h-full w-full rounded-full"
						})
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						dir: "rtl",
						className: "rounded-xl border border-[#d4af37]/50 bg-[#05070d]/88 px-2.5 py-1.5 text-right sm:px-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-1.5 text-[11px] font-bold text-white sm:text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: character.nameAr }),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-white/35",
									children: "·"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[#f5d77f]",
									children: ANIM_LABELS[animLabel]
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "text-[9px] text-white/60 sm:text-[10px]",
							children: hudContext === "driving" ? "وضع القيادة" : hudContext === "swimming" ? "في الماء (العصا للغوص والسباحة)" : hudContext === "climbing" ? "تسلق تلقائي للجدار" : hudContext === "sitting" ? "جلوس" : "التجول والقتال"
						})]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					dir: "rtl",
					className: "pointer-events-auto flex items-center gap-1.5",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: cycleWeaponMode,
							"aria-label": "تبديل السلاح",
							className: "inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d4af37]/65 bg-[#05070d]/88 px-2.5 text-[11px] font-bold text-white transition-colors hover:border-[#f5d77f] sm:h-10 sm:px-3",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(IconSword, { className: "h-3.5 w-3.5 text-[#f5d77f]" }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "flex items-center gap-1",
									children: [(weaponMode === "dual" || weaponMode === "blue") && /* @__PURE__ */ import_jsx_runtime.jsx("span", { className: "h-2 w-2 rounded-full bg-[#38bdf8] shadow-[0_0_6px_#38bdf8]" }), (weaponMode === "dual" || weaponMode === "red") && /* @__PURE__ */ import_jsx_runtime.jsx("span", { className: "h-2 w-2 rounded-full bg-[#ef4444] shadow-[0_0_6px_#ef4444]" })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "hidden sm:inline",
									children: WEAPON_MODE_LABELS[weaponMode]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => setInventoryOpen((v) => !v),
							"aria-label": "المخزون",
							className: `relative inline-flex h-9 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold transition-colors sm:h-10 sm:px-3 ${inventoryOpen ? "border-[#38bdf8] bg-[#0284c7]/30 text-white" : "border-[#d4af37]/60 bg-[#05070d]/88 text-[#f5d77f] hover:border-[#f5d77f]"}`,
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(IconInventoryBag, { className: "h-3.5 w-3.5" }),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "hidden sm:inline",
									children: "المخزون"
								}),
								totalInvCount > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "rounded-full bg-[#08eaa0] px-1.5 text-[9px] font-extrabold text-[#04100d]",
									children: totalInvCount
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: cycleCamPreset,
							"aria-label": "تغيير الكاميرا",
							className: "inline-flex h-9 items-center gap-1 rounded-full border border-[#d4af37]/55 bg-[#05070d]/88 px-2.5 text-[11px] font-bold text-white transition-colors hover:border-[#f5d77f] hover:text-[#f5d77f] sm:h-10 sm:px-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Eye, {
								className: "h-3.5 w-3.5 text-[#d4af37]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "hidden md:inline",
								children: camPreset === "near" ? "قريب" : camPreset === "far" ? "بعيد" : "متوسط"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => {
								resetPlayerTriggerRef.current = true;
							},
							"aria-label": "نقطة البداية",
							className: "inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#d4af37]/45 bg-[#05070d]/88 text-white/90 transition-colors hover:border-[#f5d77f] sm:h-10 sm:w-auto sm:gap-1 sm:px-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, {
								className: "h-3.5 w-3.5 text-[#d4af37]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "hidden text-[11px] font-bold lg:inline",
								children: "نقطة البداية"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: onOpenCustomize,
							"aria-label": "تخصيص الشخصية",
							className: "inline-flex h-9 items-center gap-1 rounded-full border border-[#d4af37]/60 bg-[#05070d]/88 px-2.5 text-[11px] font-bold text-[#f5d77f] transition-colors hover:bg-[#11172a] sm:h-10 sm:px-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(UserCog, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "hidden sm:inline",
								children: "تخصيص"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: onExitArena,
							"aria-label": "رجوع",
							className: "inline-flex h-9 items-center gap-1 rounded-full border border-[#d4af37]/60 bg-[#05070d]/88 px-2.5 text-[11px] font-bold text-white transition-colors hover:border-[#f5d77f] hover:text-[#f5d77f] sm:h-10 sm:px-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, {
								className: "h-3.5 w-3.5 text-[#d4af37]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "رجوع" })]
						})
					]
				})]
			}),
			nearbyLootUi.length > 0 && hudContext !== "driving" && /* @__PURE__ */ import_jsx_runtime.jsxs("aside", {
				dir: "rtl",
				"aria-label": "غنائم قريبة",
				className: "pointer-events-auto absolute top-20 right-3 z-20 flex w-48 flex-col gap-1.5 rounded-xl border border-[#d4af37]/65 bg-[#05070d]/95 p-2 shadow-[0_8px_28px_rgba(0,0,0,0.75)] sm:right-5 sm:w-56",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-between border-b border-white/10 pb-1 text-[10px] font-extrabold text-[#f5d77f]",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
						className: "inline-flex items-center gap-1",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconPickupLoot, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "غنائم قريبة" })]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "text-white/55",
						children: "اضغط للأخذ"
					})]
				}), nearbyLootUi.map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: () => {
						pickLootIdRef.current = item.id;
					},
					className: `flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-right transition-transform active:scale-95 ${RARITY_STYLES[item.rarity]}`,
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "truncate text-[11px] font-bold text-white",
							children: item.nameAr
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "text-[9px] opacity-80",
							children: item.categoryAr
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx(IconPickupLoot, { className: "h-4 w-4 shrink-0" })]
				}, item.id))]
			}),
			inventoryOpen && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				dir: "rtl",
				role: "dialog",
				"aria-label": "المخزون",
				onPointerDown: (e) => e.stopPropagation(),
				className: "pointer-events-auto absolute top-16 left-3 z-30 flex max-h-[62vh] w-64 flex-col rounded-2xl border border-[#d4af37]/70 bg-[#05070d]/96 p-3 shadow-2xl sm:left-5 sm:w-72",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mb-2 flex items-center justify-between border-b border-white/10 pb-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-1.5 text-xs font-extrabold text-[#f5d77f]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconInventoryBag, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
							"المخزون (",
							totalInvCount,
							")"
						] })]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: () => setInventoryOpen(false),
						"aria-label": "إغلاق المخزون",
						className: "flex h-6 w-6 items-center justify-center rounded-full border border-[#d4af37]/50 text-white/80 hover:border-[#f5d77f]",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(IconClose, { className: "h-3.5 w-3.5" })
					})]
				}), inventoryItems.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "py-6 text-center text-[11px] leading-relaxed text-white/60",
					children: "المخزون فارغ حالياً. اقترب من العناصر المتوهجة في الساحة واضغط عليها من القائمة الجانبية لالتقاطها!"
				}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "flex flex-col gap-1.5 overflow-y-auto pr-0.5",
					children: inventoryItems.map((entry) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: `flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 ${RARITY_STYLES[entry.rarity]}`,
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "truncate text-[11px] font-bold text-white",
								children: entry.nameAr
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "text-[9px] opacity-80",
								children: [
									entry.categoryAr,
									" · ×",
									entry.count
								]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => {
								let buffMsg = "تأثير نشط";
								if (entry.id === "loot_turbo_chip" || entry.id === "loot_aether_crystal") {
									speedBuffTimerRef.current = 8;
									buffMsg = "تعزيز السرعة (+42% لـ 8ث)";
								} else if (entry.id === "loot_nano_medkit") {
									jumpBuffTimerRef.current = 8;
									buffMsg = "تعزيز القفز (+28% لـ 8ث)";
								} else {
									shieldBuffTimerRef.current = 8;
									speedBuffTimerRef.current = Math.max(speedBuffTimerRef.current, 6);
									buffMsg = "درع طاقة + سرعة (8ث)";
								}
								playPickupSound();
								showBuffToast(buffMsg, 8e3);
								showNotice(`تم استخدام: ${entry.nameAr} — ${buffMsg}`);
								setInventoryItems((prev) => prev.map((p) => p.id === entry.id ? {
									...p,
									count: p.count - 1
								} : p).filter((p) => p.count > 0));
							},
							className: "shrink-0 rounded-md border border-white/25 bg-[#05070d]/70 px-2 py-0.5 text-[10px] font-bold text-white hover:border-[#f5d77f]",
							children: "استخدام"
						})]
					}, entry.id))
				})]
			}),
			(lootNotice || activeBuffLabel) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				dir: "rtl",
				className: "pointer-events-none fixed top-16 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1",
				children: [lootNotice && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "rounded-full border border-[#08eaa0]/70 bg-[#05070d]/94 px-3.5 py-1 text-[11px] font-bold text-[#08eaa0] shadow-lg",
					children: lootNotice
				}), activeBuffLabel && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "rounded-full border border-[#38bdf8]/75 bg-[#05070d]/94 px-3 py-0.5 text-[10px] font-bold text-[#7dd3fc] shadow-md",
					children: activeBuffLabel
				})]
			}),
			interactPrompt && hudContext !== "driving" && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "pointer-events-auto absolute bottom-20 left-1/2 z-20 -translate-x-1/2 transition-all duration-200 sm:bottom-24",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: () => {
						interactQueuedRef.current = true;
					},
					className: "inline-flex items-center gap-2 rounded-full border border-[#f5d77f] bg-[#05070d]/95 px-4 py-2 text-xs font-bold text-white shadow-[0_0_20px_rgba(212,175,55,0.3)] transition-transform active:scale-95",
					children: [
						interactIcon,
						/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: INTERACT_LABELS[interactPrompt] }),
						/* @__PURE__ */ import_jsx_runtime.jsx("kbd", {
							className: "rounded border border-[#f5d77f]/45 bg-[#d4af37]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#f5d77f]",
							children: "E"
						})
					]
				})
			}),
			hudContext === "driving" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				dir: "ltr",
				className: "pointer-events-none absolute top-16 right-4 z-20 flex items-center gap-2 rounded-full border border-[#d4af37]/65 bg-[#05070d]/94 px-3 py-1.5 shadow-[0_0_16px_rgba(212,175,55,0.22)] transition-all duration-200 sm:top-20 sm:right-6",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx(IconSteeringWheel, { className: "h-4 w-4 text-[#d4af37]" }),
					/* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "font-mono text-sm font-extrabold tabular-nums text-white",
						children: carSpeedKmh
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "text-[10px] font-bold text-[#f5d77f]",
						children: "KM/H"
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				dir: "ltr",
				className: "safe-hud-padding pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between",
				children: [
					hudContext === "driving" ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "pointer-events-auto flex items-center gap-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							"aria-label": "اتجاه يسار",
							onPointerDown: (e) => {
								e.stopPropagation();
								safeSetPointerCapture(e.currentTarget, e.pointerId);
								steerLeftPtrsRef.current.add(e.pointerId);
								syncCarSteer();
							},
							onPointerUp: (e) => {
								e.stopPropagation();
								steerLeftPtrsRef.current.delete(e.pointerId);
								syncCarSteer();
								safeReleasePointerCapture(e.currentTarget, e.pointerId);
							},
							onPointerCancel: (e) => {
								steerLeftPtrsRef.current.delete(e.pointerId);
								syncCarSteer();
								safeReleasePointerCapture(e.currentTarget, e.pointerId);
							},
							className: "flex h-14 w-14 touch-none items-center justify-center rounded-full border border-[#d4af37]/80 bg-[#05070d]/90 text-white shadow-[0_0_16px_rgba(212,175,55,0.22)] active:scale-95 active:border-[#38bdf8]",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(IconArrowLeft, { className: "h-6 w-6" })
						}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							"aria-label": "اتجاه يمين",
							onPointerDown: (e) => {
								e.stopPropagation();
								safeSetPointerCapture(e.currentTarget, e.pointerId);
								steerRightPtrsRef.current.add(e.pointerId);
								syncCarSteer();
							},
							onPointerUp: (e) => {
								e.stopPropagation();
								steerRightPtrsRef.current.delete(e.pointerId);
								syncCarSteer();
								safeReleasePointerCapture(e.currentTarget, e.pointerId);
							},
							onPointerCancel: (e) => {
								steerRightPtrsRef.current.delete(e.pointerId);
								syncCarSteer();
								safeReleasePointerCapture(e.currentTarget, e.pointerId);
							},
							className: "flex h-14 w-14 touch-none items-center justify-center rounded-full border border-[#d4af37]/80 bg-[#05070d]/90 text-white shadow-[0_0_16px_rgba(212,175,55,0.22)] active:scale-95 active:border-[#38bdf8]",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(IconArrowRight, { className: "h-6 w-6" })
						})]
					}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "pointer-events-auto flex flex-col items-center gap-1.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: cycleSpeedMode,
							onPointerDown: (e) => e.stopPropagation(),
							"aria-label": "تغيير نمط السرعة",
							dir: "rtl",
							className: `inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold shadow-[0_4px_14px_rgba(0,0,0,0.55)] transition-colors active:scale-95 ${speedMode === "integrated" ? "border-[#d4af37]/85 bg-[#05070d]/92 text-[#f5d77f]" : speedMode === "walk" ? "border-[#08eaa0]/85 bg-[#051a14]/92 text-[#08eaa0]" : speedMode === "run" ? "border-[#f5d77f]/90 bg-[#1f1907]/92 text-[#fde68a]" : "border-[#38bdf8]/90 bg-[#041a2b]/92 text-[#7dd3fc]"}`,
							children: [
								speedMode === "integrated" ? /* @__PURE__ */ import_jsx_runtime.jsx(IconSpeedGauge, { className: "h-3.5 w-3.5" }) : speedMode === "walk" ? /* @__PURE__ */ import_jsx_runtime.jsx(IconWalk, { className: "h-3.5 w-3.5" }) : speedMode === "run" ? /* @__PURE__ */ import_jsx_runtime.jsx(IconRun, { className: "h-3.5 w-3.5" }) : /* @__PURE__ */ import_jsx_runtime.jsx(IconSprint, { className: "h-3.5 w-3.5" }),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: SPEED_MODE_LABELS[speedMode] }),
								speedMode === "integrated" && joyZone !== "idle" && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "text-[10px] font-bold text-white/85",
									children: ["· ", joyZone === "walk" ? "مشي" : joyZone === "run" ? "جري" : "عدو"]
								})
							]
						}), (() => {
							const effZone = speedMode === "integrated" ? joyZone : joyZone === "idle" ? "idle" : speedMode;
							const isIntegrated = speedMode === "integrated";
							return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								role: "application",
								"aria-label": "عصا الحركة",
								onPointerDown: handleJoyDown,
								onPointerMove: handleJoyMove,
								onPointerUp: handleJoyEnd,
								onPointerCancel: handleJoyEnd,
								className: `relative flex h-36 w-36 touch-none items-center justify-center rounded-full border-2 bg-[#05070d]/76 shadow-[0_0_24px_rgba(5,7,13,0.72)] transition-colors sm:h-40 sm:w-40 ${effZone === "sprint" ? "border-[#38bdf8] shadow-[0_0_22px_rgba(56,189,248,0.4)]" : "border-[#d4af37]/80"}`,
								children: [
									isIntegrated && /* @__PURE__ */ import_jsx_runtime.jsx("div", { className: `pointer-events-none absolute inset-1 rounded-full border border-dashed transition-colors ${effZone === "sprint" ? "border-[#38bdf8]/90 bg-[#38bdf8]/12" : "border-[#38bdf8]/35"}` }),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: `pointer-events-none absolute h-[72%] w-[72%] rounded-full border transition-colors ${effZone === "run" ? "border-[#f5d77f] bg-[#f5d77f]/14" : isIntegrated ? "border-[#f5d77f]/45" : "border-white/18"}` }),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: `pointer-events-none absolute h-[42%] w-[42%] rounded-full border transition-colors ${effZone === "walk" ? "border-[#08eaa0] bg-[#08eaa0]/18" : isIntegrated ? "border-[#08eaa0]/50" : "border-white/15"}` }),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "pointer-events-none absolute top-[5px] text-[8px] font-bold tracking-wide text-[#7dd3fc]/85",
										children: isIntegrated ? "عدو" : SPEED_MODE_LABELS[speedMode]
									}),
									isIntegrated && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "pointer-events-none absolute bottom-[16%] text-[8px] font-bold text-[#f5d77f]/85",
										children: "جري"
									}), joyZone === "idle" && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "pointer-events-none absolute top-[24%] text-[8px] font-bold text-[#08eaa0]/90",
										children: "مشي"
									})] }),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: `pointer-events-none absolute h-11 w-11 rounded-full border-2 border-white/90 shadow-[0_0_16px_rgba(212,175,55,0.5)] sm:h-12 sm:w-12 ${effZone === "sprint" ? "bg-gradient-to-b from-[#7dd3fc] to-[#0284c7]" : effZone === "walk" ? "bg-gradient-to-b from-[#6ee7b7] to-[#059669]" : "bg-gradient-to-b from-[#f5d77f] to-[#b58a24]"}`,
										style: { transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }
									})
								]
							});
						})()]
					}),
					hudContext === "driving" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "pointer-events-auto flex flex-col items-end gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								"aria-label": "بوري السيارة",
								onPointerDown: (e) => {
									e.stopPropagation();
									triggerHorn();
								},
								className: `flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border transition-all active:scale-95 ${hornActive ? "border-[#38bdf8] bg-[#0284c7] text-white" : "border-[#38bdf8]/70 bg-[#05070d]/90 text-[#7dd3fc]"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconHorn, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[9px] font-bold",
									children: "بوري"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								"aria-label": "النزول من السيارة",
								onPointerDown: (e) => {
									e.stopPropagation();
									interactQueuedRef.current = true;
								},
								className: "flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border border-[#f5d77f]/80 bg-[#05070d]/90 text-white active:scale-95",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconCarExit, { className: "h-4 w-4 text-[#f5d77f]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[9px] font-bold",
									children: "خروج"
								})]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-end gap-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								"aria-label": "فرامل أو رجوع",
								onPointerDown: (e) => {
									e.stopPropagation();
									safeSetPointerCapture(e.currentTarget, e.pointerId);
									brakePtrsRef.current.add(e.pointerId);
									syncCarThrottle();
								},
								onPointerUp: (e) => {
									e.stopPropagation();
									brakePtrsRef.current.delete(e.pointerId);
									syncCarThrottle();
									safeReleasePointerCapture(e.currentTarget, e.pointerId);
								},
								onPointerCancel: (e) => {
									brakePtrsRef.current.delete(e.pointerId);
									syncCarThrottle();
									safeReleasePointerCapture(e.currentTarget, e.pointerId);
								},
								className: "flex h-12 w-12 touch-none flex-col items-center justify-center rounded-full border border-[#d4af37]/75 bg-[#05070d]/90 text-white active:scale-95",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconBrakePedal, { className: "h-4 w-4 text-white/90" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[9px] font-bold",
									children: "فرامل"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								"aria-label": "انطلاق السيارة",
								onPointerDown: (e) => {
									e.stopPropagation();
									safeSetPointerCapture(e.currentTarget, e.pointerId);
									gasPtrsRef.current.add(e.pointerId);
									syncCarThrottle();
								},
								onPointerUp: (e) => {
									e.stopPropagation();
									gasPtrsRef.current.delete(e.pointerId);
									syncCarThrottle();
									safeReleasePointerCapture(e.currentTarget, e.pointerId);
								},
								onPointerCancel: (e) => {
									gasPtrsRef.current.delete(e.pointerId);
									syncCarThrottle();
									safeReleasePointerCapture(e.currentTarget, e.pointerId);
								},
								className: "flex h-15 w-15 touch-none flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_20px_rgba(212,175,55,0.3)] active:scale-95 active:bg-[#d4af37] active:text-[#05070d] sm:h-16 sm:w-16",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconGasPedal, { className: "h-5 w-5 text-[#f5d77f]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[9.5px] font-extrabold",
									children: "قيادة"
								})]
							})]
						})]
					}),
					hudContext === "swimming" && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "pointer-events-auto flex items-end gap-2",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							"aria-label": "قفز من المسبح",
							onPointerDown: (e) => {
								e.stopPropagation();
								jumpQueuedRef.current = true;
							},
							className: "flex h-15 w-15 touch-none flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_20px_rgba(212,175,55,0.28)] active:scale-95 sm:h-16 sm:w-16",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconJump, { className: "h-5 w-5 text-[#f5d77f]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "text-[9px] font-extrabold",
								children: "قفز"
							})]
						})
					}),
					hudContext === "climbing" && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "pointer-events-auto flex items-end gap-2",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							"aria-label": "قفز من الجدار",
							onPointerDown: (e) => {
								e.stopPropagation();
								jumpQueuedRef.current = true;
							},
							className: "flex h-15 w-15 touch-none flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_20px_rgba(212,175,55,0.28)] active:scale-95 sm:h-16 sm:w-16",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconWallJump, { className: "h-5 w-5 text-[#f5d77f]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "text-[9px] font-extrabold",
								children: "قفز"
							})]
						})
					}),
					hudContext === "sitting" && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "pointer-events-auto flex items-end",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							"aria-label": "القيام",
							onPointerDown: (e) => {
								e.stopPropagation();
								interactQueuedRef.current = true;
							},
							className: "flex h-14 w-14 touch-none flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_18px_rgba(212,175,55,0.28)] active:scale-95",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconInteractHand, { className: "h-5 w-5 text-[#f5d77f]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "text-[9px] font-bold",
								children: "قيام"
							})]
						})
					}),
					hudContext === "explore" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-end gap-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									"aria-label": "شقلبة خلفية",
									onPointerDown: (e) => {
										e.stopPropagation();
										flipQueuedRef.current = "backflip";
									},
									className: "flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border border-[#d4af37]/60 bg-[#05070d]/90 text-white active:scale-95 sm:h-12 sm:w-12",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconFlip, { className: "h-3.5 w-3.5 text-[#f5d77f]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[9px] font-bold leading-tight",
										children: "شقلبة"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									"aria-label": "انزلاق",
									onPointerDown: (e) => {
										e.stopPropagation();
										slideQueuedRef.current = true;
									},
									className: "flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border border-[#d4af37]/60 bg-[#05070d]/90 text-white active:scale-95 sm:h-12 sm:w-12",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconSlide, { className: "h-3.5 w-3.5 text-white" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[9px] font-bold leading-tight",
										children: "انزلاق"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									"aria-label": "دحرجة",
									onPointerDown: (e) => {
										e.stopPropagation();
										rollQueuedRef.current = true;
									},
									className: "flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border border-[#d4af37]/60 bg-[#05070d]/90 text-white active:scale-95 sm:h-12 sm:w-12",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconRoll, { className: "h-3.5 w-3.5 text-white" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[9px] font-bold leading-tight",
										children: "دحرجة"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									"aria-label": "انبطاح",
									onPointerDown: (e) => {
										e.stopPropagation();
										proneQueuedRef.current = true;
									},
									className: `flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border transition-colors active:scale-95 sm:h-12 sm:w-12 ${isProneUi ? "border-[#38bdf8] bg-[#0284c7] text-white" : "border-[#d4af37]/60 bg-[#05070d]/90 text-white"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconProne, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[9px] font-bold leading-tight",
										children: "انبطاح"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									"aria-label": "انحناء",
									onPointerDown: (e) => {
										e.stopPropagation();
										crouchToggleQueuedRef.current = true;
									},
									className: `flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border transition-colors active:scale-95 sm:h-12 sm:w-12 ${isCrouchUi ? "border-[#38bdf8] bg-[#0284c7] text-white" : "border-[#d4af37]/60 bg-[#05070d]/90 text-white"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconCrouch, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[9px] font-bold leading-tight",
										children: "انحناء"
									})]
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-end gap-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									"aria-label": "دفاع",
									onPointerDown: (e) => {
										e.stopPropagation();
										safeSetPointerCapture(e.currentTarget, e.pointerId);
										blockPtrsRef.current.add(e.pointerId);
										blockHeldRef.current = true;
									},
									onPointerUp: (e) => {
										e.stopPropagation();
										blockPtrsRef.current.delete(e.pointerId);
										blockHeldRef.current = blockPtrsRef.current.size > 0;
										safeReleasePointerCapture(e.currentTarget, e.pointerId);
									},
									onPointerCancel: (e) => {
										blockPtrsRef.current.delete(e.pointerId);
										blockHeldRef.current = blockPtrsRef.current.size > 0;
										safeReleasePointerCapture(e.currentTarget, e.pointerId);
									},
									className: `flex h-12 w-12 touch-none flex-col items-center justify-center rounded-full border transition-colors active:scale-95 ${isBlockUi ? "border-[#38bdf8] bg-[#0284c7] text-white" : "border-[#38bdf8]/80 bg-[#05070d]/90 text-[#7dd3fc]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconShieldBlock, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[9px] font-bold",
										children: "دفاع"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									"aria-label": "قفز",
									onPointerDown: (e) => {
										e.stopPropagation();
										jumpQueuedRef.current = true;
									},
									className: "flex h-14 w-14 touch-none flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/90 text-white shadow-[0_0_16px_rgba(212,175,55,0.22)] active:scale-95",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(IconJump, { className: "h-5 w-5 text-white" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[9.5px] font-extrabold",
										children: "قفز"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									"aria-label": isAirborneUi ? "هجوم مندفع" : "هجوم",
									onPointerDown: (e) => {
										e.stopPropagation();
										attackQueuedRef.current = true;
									},
									className: `flex h-16 w-16 touch-none flex-col items-center justify-center rounded-full border-2 text-white transition-colors active:scale-95 ${isAirborneUi ? "border-[#38bdf8] bg-[#082438]/95 shadow-[0_0_24px_rgba(56,189,248,0.55)]" : "border-[#f5d77f] bg-[#05070d]/92 shadow-[0_0_22px_rgba(212,175,55,0.34)]"}`,
									children: [isAirborneUi ? /* @__PURE__ */ import_jsx_runtime.jsx(IconPlungeAttack, { className: "h-6 w-6 text-[#7dd3fc]" }) : weaponMode !== "none" ? /* @__PURE__ */ import_jsx_runtime.jsx(IconSword, { className: "h-6 w-6 text-[#f5d77f]" }) : /* @__PURE__ */ import_jsx_runtime.jsx(IconFistAttack, { className: "h-6 w-6 text-[#f5d77f]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[9px] font-extrabold",
										children: isAirborneUi ? "مندفع" : "هجوم"
									})]
								})
							]
						})]
					})
				]
			})
		]
	});
}
export { CharacterTestArenaView };
