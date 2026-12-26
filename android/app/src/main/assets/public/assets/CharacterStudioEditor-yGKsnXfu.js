import { A as Info, D as RotateCcw, E as RotateCw, F as require_react, I as __toESM, M as createLucideIcon, O as Play, P as require_jsx_runtime, T as X, _ as findWardrobeItem, b as pushAppNotification, c as normalizeCharacterName, d as saveCharacterConfig, f as ALL_WARDROBE_ITEMS, g as WARDROBE_COUNTS, h as WARDROBE_CATEGORY_META, j as ArrowRight, k as LoaderCircle, m as FIT_SCALE_LIMITS, p as DEFAULT_KARIN_WARDROBE, t as DEFAULT_UNNAMED_CHARACTER, v as getWardrobeFitScale, x as isPermissionGranted, y as resolveWardrobeColor } from "./index-Lx786udi.js";
import { $ as Plane, A as HemisphereLight, B as MOUSE, H as Matrix4, J as NearestFilter, K as MeshStandardMaterial, L as LinearFilter, N as InterpolateLinear, O as GridHelper, Q as PerspectiveCamera, R as LinearMipmapLinearFilter, S as DirectionalLight, U as Mesh, V as MathUtils, W as MeshBasicMaterial, X as NearestMipmapNearestFilter, Y as NearestMipmapLinearFilter, _ as CompressedTexture, _t as Texture, a as loadCharacterModel, b as CylinderGeometry, bt as Vector2, c as CharacterAnimator, ct as RingGeometry, d as BufferAttribute, g as Color, gt as TOUCH, h as ClampToEdgeWrapping, i as buildStylizedAnimeCharacterWithVrm, it as Quaternion, j as ImageUtils, k as Group, l as preloadKarinVrmAvatars, m as CircleGeometry, n as disposeObject3D, o as applyInstantWardrobeColors, ot as Ray, p as CanvasTexture, pt as Spherical, q as MirroredRepeatWrapping, r as scheduleAfterDraw, rt as PropertyBinding, st as RepeatWrapping, t as createStudioRenderer, u as BoxGeometry, ut as Scene, vt as TextureSource, x as DataTexture, xt as Vector3, y as Controls, z as LinearMipmapNearestFilter } from "./rendererUtils-TOROeSdl.js";
import { t as Check } from "./KarinCharacterSelectPage-Cr92bMpF.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Crown = createLucideIcon("crown", [["path", {
	d: "M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z",
	key: "1vdc57"
}], ["path", {
	d: "M5 21h14",
	key: "11awu3"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Download = createLucideIcon("download", [
	["path", {
		d: "M12 15V3",
		key: "m9g1x1"
	}],
	["path", {
		d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",
		key: "ih7n3h"
	}],
	["path", {
		d: "m7 10 5 5 5-5",
		key: "brsn70"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var FileJson = createLucideIcon("file-json", [
	["path", {
		d: "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",
		key: "1rqfz7"
	}],
	["path", {
		d: "M14 2v4a2 2 0 0 0 2 2h4",
		key: "tnqrlb"
	}],
	["path", {
		d: "M10 12a1 1 0 0 0-1 1v1a1 1 0 0 1-1 1 1 1 0 0 1 1 1v1a1 1 0 0 0 1 1",
		key: "1oajmo"
	}],
	["path", {
		d: "M14 18a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1 1 1 0 0 1-1-1v-1a1 1 0 0 0-1-1",
		key: "mpwhp6"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Footprints = createLucideIcon("footprints", [
	["path", {
		d: "M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z",
		key: "1dudjm"
	}],
	["path", {
		d: "M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z",
		key: "l2t8xc"
	}],
	["path", {
		d: "M16 17h4",
		key: "1dejxt"
	}],
	["path", {
		d: "M4 13h4",
		key: "1bwh8b"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Gem = createLucideIcon("gem", [
	["path", {
		d: "M10.5 3 8 9l4 13 4-13-2.5-6",
		key: "b3dvk1"
	}],
	["path", {
		d: "M17 3a2 2 0 0 1 1.6.8l3 4a2 2 0 0 1 .013 2.382l-7.99 10.986a2 2 0 0 1-3.247 0l-7.99-10.986A2 2 0 0 1 2.4 7.8l2.998-3.997A2 2 0 0 1 7 3z",
		key: "7w4byz"
	}],
	["path", {
		d: "M2 9h20",
		key: "16fsjt"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Grid2x2 = createLucideIcon("grid-2x2", [
	["path", {
		d: "M12 3v18",
		key: "108xh3"
	}],
	["path", {
		d: "M3 12h18",
		key: "1i2n21"
	}],
	["rect", {
		x: "3",
		y: "3",
		width: "18",
		height: "18",
		rx: "2",
		key: "h1oib"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Pause = createLucideIcon("pause", [["rect", {
	x: "14",
	y: "3",
	width: "5",
	height: "18",
	rx: "1",
	key: "kaeet6"
}], ["rect", {
	x: "5",
	y: "3",
	width: "5",
	height: "18",
	rx: "1",
	key: "1wsw3u"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Save = createLucideIcon("save", [
	["path", {
		d: "M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
		key: "1c8476"
	}],
	["path", {
		d: "M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7",
		key: "1ydtos"
	}],
	["path", {
		d: "M7 3v4a1 1 0 0 0 1 1h7",
		key: "t51u73"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Scissors = createLucideIcon("scissors", [
	["circle", {
		cx: "6",
		cy: "6",
		r: "3",
		key: "1lh9wr"
	}],
	["path", {
		d: "M8.12 8.12 12 12",
		key: "1alkpv"
	}],
	["path", {
		d: "M20 4 8.12 15.88",
		key: "xgtan2"
	}],
	["circle", {
		cx: "6",
		cy: "18",
		r: "3",
		key: "fqmcym"
	}],
	["path", {
		d: "M14.8 14.8 20 20",
		key: "ptml3r"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Search = createLucideIcon("search", [["path", {
	d: "m21 21-4.34-4.34",
	key: "14j7rj"
}], ["circle", {
	cx: "11",
	cy: "11",
	r: "8",
	key: "4ej97u"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Shirt = createLucideIcon("shirt", [["path", {
	d: "M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z",
	key: "1wgbhj"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Shuffle = createLucideIcon("shuffle", [
	["path", {
		d: "m18 14 4 4-4 4",
		key: "10pe0f"
	}],
	["path", {
		d: "m18 2 4 4-4 4",
		key: "pucp1d"
	}],
	["path", {
		d: "M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22",
		key: "1ailkh"
	}],
	["path", {
		d: "M2 6h1.972a4 4 0 0 1 3.6 2.2",
		key: "km57vx"
	}],
	["path", {
		d: "M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45",
		key: "os18l9"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var SlidersHorizontal = createLucideIcon("sliders-horizontal", [
	["path", {
		d: "M10 5H3",
		key: "1qgfaw"
	}],
	["path", {
		d: "M12 19H3",
		key: "yhmn1j"
	}],
	["path", {
		d: "M14 3v4",
		key: "1sua03"
	}],
	["path", {
		d: "M16 17v4",
		key: "1q0r14"
	}],
	["path", {
		d: "M21 12h-9",
		key: "1o4lsq"
	}],
	["path", {
		d: "M21 19h-5",
		key: "1rlt1p"
	}],
	["path", {
		d: "M21 5h-7",
		key: "1oszz2"
	}],
	["path", {
		d: "M8 10v4",
		key: "tgpxqk"
	}],
	["path", {
		d: "M8 12H3",
		key: "a7s4jb"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Trash2 = createLucideIcon("trash-2", [
	["path", {
		d: "M10 11v6",
		key: "nco0om"
	}],
	["path", {
		d: "M14 11v6",
		key: "outv1u"
	}],
	["path", {
		d: "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6",
		key: "miytrc"
	}],
	["path", {
		d: "M3 6h18",
		key: "d0wm0j"
	}],
	["path", {
		d: "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
		key: "e791ji"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var User = createLucideIcon("user", [["path", {
	d: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2",
	key: "975kel"
}], ["circle", {
	cx: "12",
	cy: "7",
	r: "4",
	key: "17ys0d"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Wind = createLucideIcon("wind", [
	["path", {
		d: "M12.8 19.6A2 2 0 1 0 14 16H2",
		key: "148xed"
	}],
	["path", {
		d: "M17.5 8a2.5 2.5 0 1 1 2 4H2",
		key: "1u4tom"
	}],
	["path", {
		d: "M9.8 4.4A2 2 0 1 1 11 8H2",
		key: "75valh"
	}]
]);
// node_modules/three/examples/jsm/controls/OrbitControls.js
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
/**
* Fires when the camera has been transformed by the controls.
*
* @event OrbitControls#change
* @type {Object}
*/
var _changeEvent = { type: "change" };
/**
* Fires when an interaction was initiated.
*
* @event OrbitControls#start
* @type {Object}
*/
var _startEvent = { type: "start" };
/**
* Fires when an interaction has finished.
*
* @event OrbitControls#end
* @type {Object}
*/
var _endEvent = { type: "end" };
var _ray = new Ray();
var _plane = new Plane();
var _TILT_LIMIT = Math.cos(70 * MathUtils.DEG2RAD);
var _v = new Vector3();
var _twoPI = 2 * Math.PI;
var _STATE = {
	NONE: -1,
	ROTATE: 0,
	DOLLY: 1,
	PAN: 2,
	TOUCH_ROTATE: 3,
	TOUCH_PAN: 4,
	TOUCH_DOLLY_PAN: 5,
	TOUCH_DOLLY_ROTATE: 6
};
var _EPS = 1e-6;
/**
* Orbit controls allow the camera to orbit around a target.
*
* OrbitControls performs orbiting, dollying (zooming), and panning. Unlike {@link TrackballControls},
* it maintains the "up" direction `object.up` (+Y by default).
*
* - Orbit: Left mouse / touch: one-finger move.
* - Zoom: Middle mouse, or mousewheel / touch: two-finger spread or squish.
* - Pan: Right mouse, or left mouse + ctrl/meta/shiftKey, or arrow keys / touch: two-finger move.
*
* ```js
* const controls = new OrbitControls( camera, renderer.domElement );
*
* // controls.update() must be called after any manual changes to the camera's transform
* camera.position.set( 0, 20, 100 );
* controls.update();
*
* function animate() {
*
* 	// required if controls.enableDamping or controls.autoRotate are set to true
* 	controls.update();
*
* 	renderer.render( scene, camera );
*
* }
* ```
*
* @augments Controls
* @three_import import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
*/
var OrbitControls = class extends Controls {
	/**
	* Constructs a new controls instance.
	*
	* @param {Object3D} object - The object that is managed by the controls.
	* @param {?HTMLElement} domElement - The HTML element used for event listeners.
	*/
	constructor(object, domElement = null) {
		super(object, domElement);
		this.state = _STATE.NONE;
		/**
		* The focus point of the controls, the `object` orbits around this.
		* It can be updated manually at any point to change the focus of the controls.
		*
		* @type {Vector3}
		*/
		this.target = new Vector3();
		/**
		* The focus point of the `minTargetRadius` and `maxTargetRadius` limits.
		* It can be updated manually at any point to change the center of interest
		* for the `target`.
		*
		* @type {Vector3}
		*/
		this.cursor = new Vector3();
		/**
		* How far you can dolly in (perspective camera only).
		*
		* @type {number}
		* @default 0
		*/
		this.minDistance = 0;
		/**
		* How far you can dolly out (perspective camera only).
		*
		* @type {number}
		* @default Infinity
		*/
		this.maxDistance = 1e400;
		/**
		* How far you can zoom in (orthographic camera only).
		*
		* @type {number}
		* @default 0
		*/
		this.minZoom = 0;
		/**
		* How far you can zoom out (orthographic camera only).
		*
		* @type {number}
		* @default Infinity
		*/
		this.maxZoom = 1e400;
		/**
		* How close you can get the target to the 3D `cursor`.
		*
		* @type {number}
		* @default 0
		*/
		this.minTargetRadius = 0;
		/**
		* How far you can move the target from the 3D `cursor`.
		*
		* @type {number}
		* @default Infinity
		*/
		this.maxTargetRadius = 1e400;
		/**
		* How far you can orbit vertically, lower limit. Range is `[0, Math.PI]` radians.
		*
		* @type {number}
		* @default 0
		*/
		this.minPolarAngle = 0;
		/**
		* How far you can orbit vertically, upper limit. Range is `[0, Math.PI]` radians.
		*
		* @type {number}
		* @default Math.PI
		*/
		this.maxPolarAngle = Math.PI;
		/**
		* How far you can orbit horizontally, lower limit. If set, the interval `[ min, max ]`
		* must be a sub-interval of `[ - 2 PI, 2 PI ]`, with `( max - min < 2 PI )`.
		*
		* @type {number}
		* @default -Infinity
		*/
		this.minAzimuthAngle = -1e400;
		/**
		* How far you can orbit horizontally, upper limit. If set, the interval `[ min, max ]`
		* must be a sub-interval of `[ - 2 PI, 2 PI ]`, with `( max - min < 2 PI )`.
		*
		* @type {number}
		* @default -Infinity
		*/
		this.maxAzimuthAngle = 1e400;
		/**
		* Set to `true` to enable damping (inertia), which can be used to give a sense of weight
		* to the controls. Note that if this is enabled, you must call `update()` in your animation
		* loop.
		*
		* @type {boolean}
		* @default false
		*/
		this.enableDamping = false;
		/**
		* The damping inertia used if `enableDamping` is set to `true`.
		*
		* Note that for this to work, you must call `update()` in your animation loop.
		*
		* @type {number}
		* @default 0.05
		*/
		this.dampingFactor = .05;
		/**
		* Enable or disable zooming (dollying) of the camera.
		*
		* @type {boolean}
		* @default true
		*/
		this.enableZoom = true;
		/**
		* Speed of zooming / dollying.
		*
		* @type {number}
		* @default 1
		*/
		this.zoomSpeed = 1;
		/**
		* Enable or disable horizontal and vertical rotation of the camera.
		*
		* Note that it is possible to disable a single axis by setting the min and max of the
		* `minPolarAngle` or `minAzimuthAngle` to the same value, which will cause the vertical
		* or horizontal rotation to be fixed at that value.
		*
		* @type {boolean}
		* @default true
		*/
		this.enableRotate = true;
		/**
		* Speed of rotation.
		*
		* @type {number}
		* @default 1
		*/
		this.rotateSpeed = 1;
		/**
		* How fast to rotate the camera when the keyboard is used.
		*
		* @type {number}
		* @default 1
		*/
		this.keyRotateSpeed = 1;
		/**
		* Enable or disable camera panning.
		*
		* @type {boolean}
		* @default true
		*/
		this.enablePan = true;
		/**
		* Speed of panning.
		*
		* @type {number}
		* @default 1
		*/
		this.panSpeed = 1;
		/**
		* Defines how the camera's position is translated when panning. If `true`, the camera pans
		* in screen space. Otherwise, the camera pans in the plane orthogonal to the camera's up
		* direction.
		*
		* @type {boolean}
		* @default true
		*/
		this.screenSpacePanning = true;
		/**
		* How fast to pan the camera when the keyboard is used in
		* pixels per keypress.
		*
		* @type {number}
		* @default 7
		*/
		this.keyPanSpeed = 7;
		/**
		* Setting this property to `true` allows to zoom to the cursor's position.
		*
		* @type {boolean}
		* @default false
		*/
		this.zoomToCursor = false;
		/**
		* Set to true to automatically rotate around the target
		*
		* Note that if this is enabled, you must call `update()` in your animation loop.
		* If you want the auto-rotate speed to be independent of the frame rate (the refresh
		* rate of the display), you must pass the time `deltaTime`, in seconds, to `update()`.
		*
		* @type {boolean}
		* @default false
		*/
		this.autoRotate = false;
		/**
		* How fast to rotate around the target if `autoRotate` is `true`. The default  equates to 30 seconds
		* per orbit at 60fps.
		*
		* Note that if `autoRotate` is enabled, you must call `update()` in your animation loop.
		*
		* @type {number}
		* @default 2
		*/
		this.autoRotateSpeed = 2;
		/**
		* This object contains references to the keycodes for controlling camera panning.
		*
		* ```js
		* controls.keys = {
		* 	LEFT: 'ArrowLeft', //left arrow
		* 	UP: 'ArrowUp', // up arrow
		* 	RIGHT: 'ArrowRight', // right arrow
		* 	BOTTOM: 'ArrowDown' // down arrow
		* }
		* ```
		* @type {Object}
		*/
		this.keys = {
			LEFT: "ArrowLeft",
			UP: "ArrowUp",
			RIGHT: "ArrowRight",
			BOTTOM: "ArrowDown"
		};
		/**
		* This object contains references to the mouse actions used by the controls.
		*
		* ```js
		* controls.mouseButtons = {
		* 	LEFT: THREE.MOUSE.ROTATE,
		* 	MIDDLE: THREE.MOUSE.DOLLY,
		* 	RIGHT: THREE.MOUSE.PAN
		* }
		* ```
		* @type {Object}
		*/
		this.mouseButtons = {
			LEFT: MOUSE.ROTATE,
			MIDDLE: MOUSE.DOLLY,
			RIGHT: MOUSE.PAN
		};
		/**
		* This object contains references to the touch actions used by the controls.
		*
		* ```js
		* controls.mouseButtons = {
		* 	ONE: THREE.TOUCH.ROTATE,
		* 	TWO: THREE.TOUCH.DOLLY_PAN
		* }
		* ```
		* @type {Object}
		*/
		this.touches = {
			ONE: TOUCH.ROTATE,
			TWO: TOUCH.DOLLY_PAN
		};
		/**
		* Used internally by `saveState()` and `reset()`.
		*
		* @type {Vector3}
		*/
		this.target0 = this.target.clone();
		/**
		* Used internally by `saveState()` and `reset()`.
		*
		* @type {Vector3}
		*/
		this.position0 = this.object.position.clone();
		/**
		* Used internally by `saveState()` and `reset()`.
		*
		* @type {number}
		*/
		this.zoom0 = this.object.zoom;
		this._cursorStyle = "auto";
		this._domElementKeyEvents = null;
		this._lastPosition = new Vector3();
		this._lastQuaternion = new Quaternion();
		this._lastTargetPosition = new Vector3();
		this._quat = new Quaternion().setFromUnitVectors(object.up, new Vector3(0, 1, 0));
		this._quatInverse = this._quat.clone().invert();
		this._spherical = new Spherical();
		this._sphericalDelta = new Spherical();
		this._scale = 1;
		this._panOffset = new Vector3();
		this._rotateStart = new Vector2();
		this._rotateEnd = new Vector2();
		this._rotateDelta = new Vector2();
		this._panStart = new Vector2();
		this._panEnd = new Vector2();
		this._panDelta = new Vector2();
		this._dollyStart = new Vector2();
		this._dollyEnd = new Vector2();
		this._dollyDelta = new Vector2();
		this._dollyDirection = new Vector3();
		this._mouse = new Vector2();
		this._performCursorZoom = false;
		this._pointers = [];
		this._pointerPositions = {};
		this._controlActive = false;
		this._onPointerMove = onPointerMove.bind(this);
		this._onPointerDown = onPointerDown.bind(this);
		this._onPointerUp = onPointerUp.bind(this);
		this._onContextMenu = onContextMenu.bind(this);
		this._onMouseWheel = onMouseWheel.bind(this);
		this._onKeyDown = onKeyDown.bind(this);
		this._onTouchStart = onTouchStart.bind(this);
		this._onTouchMove = onTouchMove.bind(this);
		this._onMouseDown = onMouseDown.bind(this);
		this._onMouseMove = onMouseMove.bind(this);
		this._interceptControlDown = interceptControlDown.bind(this);
		this._interceptControlUp = interceptControlUp.bind(this);
		if (this.domElement !== null) this.connect(this.domElement);
		this.update();
	}
	/**
	* Defines the visual representation of the cursor.
	*
	* @type {('auto'|'grab')}
	* @default 'auto'
	*/
	set cursorStyle(type) {
		this._cursorStyle = type;
		if (type === "grab") this.domElement.style.cursor = "grab";
		else this.domElement.style.cursor = "auto";
	}
	get cursorStyle() {
		return this._cursorStyle;
	}
	connect(element) {
		super.connect(element);
		this.domElement.addEventListener("pointerdown", this._onPointerDown);
		this.domElement.addEventListener("pointercancel", this._onPointerUp);
		this.domElement.addEventListener("contextmenu", this._onContextMenu);
		this.domElement.addEventListener("wheel", this._onMouseWheel, { passive: false });
		this.domElement.ownerDocument.addEventListener("keydown", this._interceptControlDown, {
			passive: true,
			capture: true
		});
		this.domElement.style.touchAction = "none";
	}
	disconnect() {
		this.state = _STATE.NONE;
		this.domElement.removeEventListener("pointerdown", this._onPointerDown);
		this.domElement.ownerDocument.removeEventListener("pointermove", this._onPointerMove);
		this.domElement.ownerDocument.removeEventListener("pointerup", this._onPointerUp);
		this.domElement.removeEventListener("pointercancel", this._onPointerUp);
		this.domElement.removeEventListener("wheel", this._onMouseWheel);
		this.domElement.removeEventListener("contextmenu", this._onContextMenu);
		this.stopListenToKeyEvents();
		this.domElement.ownerDocument.removeEventListener("keydown", this._interceptControlDown, { capture: true });
		this.domElement.ownerDocument.removeEventListener("keyup", this._interceptControlUp, { capture: true });
		this._controlActive = false;
		this._pointers.length = 0;
		this._pointerPositions = {};
		this.domElement.style.touchAction = "";
		this.domElement.style.cursor = "auto";
	}
	dispose() {
		this.disconnect();
	}
	/**
	* Get the current vertical rotation, in radians.
	*
	* @return {number} The current vertical rotation, in radians.
	*/
	getPolarAngle() {
		return this._spherical.phi;
	}
	/**
	* Get the current horizontal rotation, in radians.
	*
	* @return {number} The current horizontal rotation, in radians.
	*/
	getAzimuthalAngle() {
		return this._spherical.theta;
	}
	/**
	* Returns the distance from the camera to the target.
	*
	* @return {number} The distance from the camera to the target.
	*/
	getDistance() {
		return this.object.position.distanceTo(this.target);
	}
	/**
	* Adds key event listeners to the given DOM element.
	* `window` is a recommended argument for using this method.
	*
	* @param {HTMLElement} domElement - The DOM element
	*/
	listenToKeyEvents(domElement) {
		domElement.addEventListener("keydown", this._onKeyDown);
		this._domElementKeyEvents = domElement;
	}
	/**
	* Removes the key event listener previously defined with `listenToKeyEvents()`.
	*/
	stopListenToKeyEvents() {
		if (this._domElementKeyEvents !== null) {
			this._domElementKeyEvents.removeEventListener("keydown", this._onKeyDown);
			this._domElementKeyEvents = null;
		}
	}
	/**
	* Save the current state of the controls. This can later be recovered with `reset()`.
	*/
	saveState() {
		this.target0.copy(this.target);
		this.position0.copy(this.object.position);
		this.zoom0 = this.object.zoom;
	}
	/**
	* Reset the controls to their state from either the last time the `saveState()`
	* was called, or the initial state.
	*/
	reset() {
		this.target.copy(this.target0);
		this.object.position.copy(this.position0);
		this.object.zoom = this.zoom0;
		this.object.updateProjectionMatrix();
		this.dispatchEvent(_changeEvent);
		this.update();
		this.state = _STATE.NONE;
	}
	/**
	* Programmatically pan the camera.
	*
	* @param {number} deltaX - The horizontal pan amount in pixels.
	* @param {number} deltaY - The vertical pan amount in pixels.
	*/
	pan(deltaX, deltaY) {
		this._pan(deltaX, deltaY);
		this.update();
	}
	/**
	* Programmatically dolly in (zoom in for perspective camera).
	*
	* @param {number} dollyScale - The dolly scale factor.
	*/
	dollyIn(dollyScale) {
		this._dollyIn(dollyScale);
		this.update();
	}
	/**
	* Programmatically dolly out (zoom out for perspective camera).
	*
	* @param {number} dollyScale - The dolly scale factor.
	*/
	dollyOut(dollyScale) {
		this._dollyOut(dollyScale);
		this.update();
	}
	/**
	* Programmatically rotate the camera left (around the vertical axis).
	*
	* @param {number} angle - The rotation angle in radians.
	*/
	rotateLeft(angle) {
		this._rotateLeft(angle);
		this.update();
	}
	/**
	* Programmatically rotate the camera up (around the horizontal axis).
	*
	* @param {number} angle - The rotation angle in radians.
	*/
	rotateUp(angle) {
		this._rotateUp(angle);
		this.update();
	}
	update(deltaTime = null) {
		const position = this.object.position;
		_v.copy(position).sub(this.target);
		_v.applyQuaternion(this._quat);
		this._spherical.setFromVector3(_v);
		if (this.autoRotate && this.state === _STATE.NONE) this._rotateLeft(this._getAutoRotationAngle(deltaTime));
		if (this.enableDamping) {
			this._spherical.theta += this._sphericalDelta.theta * this.dampingFactor;
			this._spherical.phi += this._sphericalDelta.phi * this.dampingFactor;
		} else {
			this._spherical.theta += this._sphericalDelta.theta;
			this._spherical.phi += this._sphericalDelta.phi;
		}
		let min = this.minAzimuthAngle;
		let max = this.maxAzimuthAngle;
		if (isFinite(min) && isFinite(max)) {
			if (min < -Math.PI) min += _twoPI;
			else if (min > Math.PI) min -= _twoPI;
			if (max < -Math.PI) max += _twoPI;
			else if (max > Math.PI) max -= _twoPI;
			if (min <= max) this._spherical.theta = Math.max(min, Math.min(max, this._spherical.theta));
			else this._spherical.theta = this._spherical.theta > (min + max) / 2 ? Math.max(min, this._spherical.theta) : Math.min(max, this._spherical.theta);
		}
		this._spherical.phi = Math.max(this.minPolarAngle, Math.min(this.maxPolarAngle, this._spherical.phi));
		this._spherical.makeSafe();
		if (this.enableDamping === true) this.target.addScaledVector(this._panOffset, this.dampingFactor);
		else this.target.add(this._panOffset);
		this.target.sub(this.cursor);
		this.target.clampLength(this.minTargetRadius, this.maxTargetRadius);
		this.target.add(this.cursor);
		let zoomChanged = false;
		if (this.zoomToCursor && this._performCursorZoom || this.object.isOrthographicCamera) this._spherical.radius = this._clampDistance(this._spherical.radius);
		else {
			const prevRadius = this._spherical.radius;
			this._spherical.radius = this._clampDistance(this._spherical.radius * this._scale);
			zoomChanged = prevRadius != this._spherical.radius;
		}
		_v.setFromSpherical(this._spherical);
		_v.applyQuaternion(this._quatInverse);
		position.copy(this.target).add(_v);
		this.object.lookAt(this.target);
		if (this.enableDamping === true) {
			this._sphericalDelta.theta *= 1 - this.dampingFactor;
			this._sphericalDelta.phi *= 1 - this.dampingFactor;
			this._panOffset.multiplyScalar(1 - this.dampingFactor);
		} else {
			this._sphericalDelta.set(0, 0, 0);
			this._panOffset.set(0, 0, 0);
		}
		if (this.zoomToCursor && this._performCursorZoom) {
			let newRadius = null;
			if (this.object.isPerspectiveCamera) {
				const prevRadius = _v.length();
				newRadius = this._clampDistance(prevRadius * this._scale);
				const radiusDelta = prevRadius - newRadius;
				this.object.position.addScaledVector(this._dollyDirection, radiusDelta);
				this.object.updateMatrixWorld();
				zoomChanged = !!radiusDelta;
			} else if (this.object.isOrthographicCamera) {
				const mouseBefore = new Vector3(this._mouse.x, this._mouse.y, 0);
				mouseBefore.unproject(this.object);
				const prevZoom = this.object.zoom;
				this.object.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.object.zoom / this._scale));
				this.object.updateProjectionMatrix();
				zoomChanged = prevZoom !== this.object.zoom;
				const mouseAfter = new Vector3(this._mouse.x, this._mouse.y, 0);
				mouseAfter.unproject(this.object);
				this.object.position.sub(mouseAfter).add(mouseBefore);
				this.object.updateMatrixWorld();
				newRadius = _v.length();
			} else {
				console.warn("WARNING: OrbitControls.js encountered an unknown camera type - zoom to cursor disabled.");
				this.zoomToCursor = false;
			}
			if (newRadius !== null) {
				if (this.screenSpacePanning) this.target.set(0, 0, -1).transformDirection(this.object.matrix).multiplyScalar(newRadius).add(this.object.position);
				else {
					_ray.origin.copy(this.object.position);
					_ray.direction.set(0, 0, -1).transformDirection(this.object.matrix);
					if (Math.abs(this.object.up.dot(_ray.direction)) < _TILT_LIMIT) this.object.lookAt(this.target);
					else {
						_plane.setFromNormalAndCoplanarPoint(this.object.up, this.target);
						_ray.intersectPlane(_plane, this.target);
					}
				}
			}
		} else if (this.object.isOrthographicCamera) {
			const prevZoom = this.object.zoom;
			this.object.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.object.zoom / this._scale));
			if (prevZoom !== this.object.zoom) {
				this.object.updateProjectionMatrix();
				zoomChanged = true;
			}
		}
		this._scale = 1;
		this._performCursorZoom = false;
		if (zoomChanged || this._lastPosition.distanceToSquared(this.object.position) > _EPS || 8 * (1 - this._lastQuaternion.dot(this.object.quaternion)) > _EPS || this._lastTargetPosition.distanceToSquared(this.target) > _EPS) {
			this.dispatchEvent(_changeEvent);
			this._lastPosition.copy(this.object.position);
			this._lastQuaternion.copy(this.object.quaternion);
			this._lastTargetPosition.copy(this.target);
			return true;
		}
		return false;
	}
	_getAutoRotationAngle(deltaTime) {
		if (deltaTime !== null) return _twoPI / 60 * this.autoRotateSpeed * deltaTime;
		else return _twoPI / 60 / 60 * this.autoRotateSpeed;
	}
	_getZoomScale(delta) {
		const normalizedDelta = Math.abs(delta * .01);
		return Math.pow(.95, this.zoomSpeed * normalizedDelta);
	}
	_rotateLeft(angle) {
		this._sphericalDelta.theta -= angle;
	}
	_rotateUp(angle) {
		this._sphericalDelta.phi -= angle;
	}
	_panLeft(distance, objectMatrix) {
		_v.setFromMatrixColumn(objectMatrix, 0);
		_v.multiplyScalar(-distance);
		this._panOffset.add(_v);
	}
	_panUp(distance, objectMatrix) {
		if (this.screenSpacePanning === true) _v.setFromMatrixColumn(objectMatrix, 1);
		else {
			_v.setFromMatrixColumn(objectMatrix, 0);
			_v.crossVectors(this.object.up, _v);
		}
		_v.multiplyScalar(distance);
		this._panOffset.add(_v);
	}
	_pan(deltaX, deltaY) {
		const element = this.domElement;
		if (this.object.isPerspectiveCamera) {
			const position = this.object.position;
			_v.copy(position).sub(this.target);
			let targetDistance = _v.length();
			targetDistance *= Math.tan(this.object.fov / 2 * Math.PI / 180);
			this._panLeft(2 * deltaX * targetDistance / element.clientHeight, this.object.matrix);
			this._panUp(2 * deltaY * targetDistance / element.clientHeight, this.object.matrix);
		} else if (this.object.isOrthographicCamera) {
			this._panLeft(deltaX * (this.object.right - this.object.left) / this.object.zoom / element.clientWidth, this.object.matrix);
			this._panUp(deltaY * (this.object.top - this.object.bottom) / this.object.zoom / element.clientHeight, this.object.matrix);
		} else {
			console.warn("WARNING: OrbitControls.js encountered an unknown camera type - pan disabled.");
			this.enablePan = false;
		}
	}
	_dollyOut(dollyScale) {
		if (this.object.isPerspectiveCamera || this.object.isOrthographicCamera) this._scale /= dollyScale;
		else {
			console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled.");
			this.enableZoom = false;
		}
	}
	_dollyIn(dollyScale) {
		if (this.object.isPerspectiveCamera || this.object.isOrthographicCamera) this._scale *= dollyScale;
		else {
			console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled.");
			this.enableZoom = false;
		}
	}
	_updateZoomParameters(x, y) {
		if (!this.zoomToCursor) return;
		this._performCursorZoom = true;
		const rect = this.domElement.getBoundingClientRect();
		const dx = x - rect.left;
		const dy = y - rect.top;
		const w = rect.width;
		const h = rect.height;
		this._mouse.x = dx / w * 2 - 1;
		this._mouse.y = -(dy / h) * 2 + 1;
		this._dollyDirection.set(this._mouse.x, this._mouse.y, 1).unproject(this.object).sub(this.object.position).normalize();
	}
	_clampDistance(dist) {
		return Math.max(this.minDistance, Math.min(this.maxDistance, dist));
	}
	_handleMouseDownRotate(event) {
		this._rotateStart.set(event.clientX, event.clientY);
	}
	_handleMouseDownDolly(event) {
		this._updateZoomParameters(event.clientX, event.clientY);
		this._dollyStart.set(event.clientX, event.clientY);
	}
	_handleMouseDownPan(event) {
		this._panStart.set(event.clientX, event.clientY);
	}
	_handleMouseMoveRotate(event) {
		this._rotateEnd.set(event.clientX, event.clientY);
		this._rotateDelta.subVectors(this._rotateEnd, this._rotateStart).multiplyScalar(this.rotateSpeed);
		const element = this.domElement;
		this._rotateLeft(_twoPI * this._rotateDelta.x / element.clientHeight);
		this._rotateUp(_twoPI * this._rotateDelta.y / element.clientHeight);
		this._rotateStart.copy(this._rotateEnd);
		this.update();
	}
	_handleMouseMoveDolly(event) {
		this._dollyEnd.set(event.clientX, event.clientY);
		this._dollyDelta.subVectors(this._dollyEnd, this._dollyStart);
		if (this._dollyDelta.y > 0) this._dollyOut(this._getZoomScale(this._dollyDelta.y));
		else if (this._dollyDelta.y < 0) this._dollyIn(this._getZoomScale(this._dollyDelta.y));
		this._dollyStart.copy(this._dollyEnd);
		if (this.zoomToCursor) {
			this._performCursorZoom = true;
			this._dollyDirection.set(this._mouse.x, this._mouse.y, 1).unproject(this.object).sub(this.object.position).normalize();
		}
		this.update();
	}
	_handleMouseMovePan(event) {
		this._panEnd.set(event.clientX, event.clientY);
		this._panDelta.subVectors(this._panEnd, this._panStart).multiplyScalar(this.panSpeed);
		this._pan(this._panDelta.x, this._panDelta.y);
		this._panStart.copy(this._panEnd);
		this.update();
	}
	_handleMouseWheel(event) {
		this._updateZoomParameters(event.clientX, event.clientY);
		if (event.deltaY < 0) this._dollyIn(this._getZoomScale(event.deltaY));
		else if (event.deltaY > 0) this._dollyOut(this._getZoomScale(event.deltaY));
		this.update();
	}
	_handleKeyDown(event) {
		let needsUpdate = false;
		switch (event.code) {
			case this.keys.UP:
				if (event.ctrlKey || event.metaKey || event.shiftKey) {
					if (this.enableRotate) this._rotateUp(_twoPI * this.keyRotateSpeed / this.domElement.clientHeight);
				} else if (this.enablePan) this._pan(0, this.keyPanSpeed);
				needsUpdate = true;
				break;
			case this.keys.BOTTOM:
				if (event.ctrlKey || event.metaKey || event.shiftKey) {
					if (this.enableRotate) this._rotateUp(-_twoPI * this.keyRotateSpeed / this.domElement.clientHeight);
				} else if (this.enablePan) this._pan(0, -this.keyPanSpeed);
				needsUpdate = true;
				break;
			case this.keys.LEFT:
				if (event.ctrlKey || event.metaKey || event.shiftKey) {
					if (this.enableRotate) this._rotateLeft(_twoPI * this.keyRotateSpeed / this.domElement.clientHeight);
				} else if (this.enablePan) this._pan(this.keyPanSpeed, 0);
				needsUpdate = true;
				break;
			case this.keys.RIGHT:
				if (event.ctrlKey || event.metaKey || event.shiftKey) {
					if (this.enableRotate) this._rotateLeft(-_twoPI * this.keyRotateSpeed / this.domElement.clientHeight);
				} else if (this.enablePan) this._pan(-this.keyPanSpeed, 0);
				needsUpdate = true;
		}
		if (needsUpdate) {
			event.preventDefault();
			this.update();
		}
	}
	_handleTouchStartRotate(event) {
		if (this._pointers.length === 1) this._rotateStart.set(event.pageX, event.pageY);
		else {
			const position = this._getSecondPointerPosition(event);
			const x = .5 * (event.pageX + position.x);
			const y = .5 * (event.pageY + position.y);
			this._rotateStart.set(x, y);
		}
	}
	_handleTouchStartPan(event) {
		if (this._pointers.length === 1) this._panStart.set(event.pageX, event.pageY);
		else {
			const position = this._getSecondPointerPosition(event);
			const x = .5 * (event.pageX + position.x);
			const y = .5 * (event.pageY + position.y);
			this._panStart.set(x, y);
		}
	}
	_handleTouchStartDolly(event) {
		const position = this._getSecondPointerPosition(event);
		const dx = event.pageX - position.x;
		const dy = event.pageY - position.y;
		const distance = Math.sqrt(dx * dx + dy * dy);
		this._dollyStart.set(0, distance);
	}
	_handleTouchStartDollyPan(event) {
		if (this.enableZoom) this._handleTouchStartDolly(event);
		if (this.enablePan) this._handleTouchStartPan(event);
	}
	_handleTouchStartDollyRotate(event) {
		if (this.enableZoom) this._handleTouchStartDolly(event);
		if (this.enableRotate) this._handleTouchStartRotate(event);
	}
	_handleTouchMoveRotate(event) {
		if (this._pointers.length == 1) this._rotateEnd.set(event.pageX, event.pageY);
		else {
			const position = this._getSecondPointerPosition(event);
			const x = .5 * (event.pageX + position.x);
			const y = .5 * (event.pageY + position.y);
			this._rotateEnd.set(x, y);
		}
		this._rotateDelta.subVectors(this._rotateEnd, this._rotateStart).multiplyScalar(this.rotateSpeed);
		const element = this.domElement;
		this._rotateLeft(_twoPI * this._rotateDelta.x / element.clientHeight);
		this._rotateUp(_twoPI * this._rotateDelta.y / element.clientHeight);
		this._rotateStart.copy(this._rotateEnd);
	}
	_handleTouchMovePan(event) {
		if (this._pointers.length === 1) this._panEnd.set(event.pageX, event.pageY);
		else {
			const position = this._getSecondPointerPosition(event);
			const x = .5 * (event.pageX + position.x);
			const y = .5 * (event.pageY + position.y);
			this._panEnd.set(x, y);
		}
		this._panDelta.subVectors(this._panEnd, this._panStart).multiplyScalar(this.panSpeed);
		this._pan(this._panDelta.x, this._panDelta.y);
		this._panStart.copy(this._panEnd);
	}
	_handleTouchMoveDolly(event) {
		const position = this._getSecondPointerPosition(event);
		const dx = event.pageX - position.x;
		const dy = event.pageY - position.y;
		const distance = Math.sqrt(dx * dx + dy * dy);
		this._dollyEnd.set(0, distance);
		this._dollyDelta.set(0, Math.pow(this._dollyEnd.y / this._dollyStart.y, this.zoomSpeed));
		this._dollyOut(this._dollyDelta.y);
		this._dollyStart.copy(this._dollyEnd);
		const centerX = (event.pageX + position.x) * .5;
		const centerY = (event.pageY + position.y) * .5;
		this._updateZoomParameters(centerX, centerY);
	}
	_handleTouchMoveDollyPan(event) {
		if (this.enableZoom) this._handleTouchMoveDolly(event);
		if (this.enablePan) this._handleTouchMovePan(event);
	}
	_handleTouchMoveDollyRotate(event) {
		if (this.enableZoom) this._handleTouchMoveDolly(event);
		if (this.enableRotate) this._handleTouchMoveRotate(event);
	}
	_addPointer(event) {
		this._pointers.push(event.pointerId);
	}
	_removePointer(event) {
		delete this._pointerPositions[event.pointerId];
		for (let i = 0; i < this._pointers.length; i++) if (this._pointers[i] == event.pointerId) {
			this._pointers.splice(i, 1);
			return;
		}
	}
	_isTrackingPointer(event) {
		for (let i = 0; i < this._pointers.length; i++) if (this._pointers[i] == event.pointerId) return true;
		return false;
	}
	_trackPointer(event) {
		let position = this._pointerPositions[event.pointerId];
		if (position === void 0) {
			position = new Vector2();
			this._pointerPositions[event.pointerId] = position;
		}
		position.set(event.pageX, event.pageY);
	}
	_getSecondPointerPosition(event) {
		const pointerId = event.pointerId === this._pointers[0] ? this._pointers[1] : this._pointers[0];
		return this._pointerPositions[pointerId];
	}
	_customWheelEvent(event) {
		const mode = event.deltaMode;
		const newEvent = {
			clientX: event.clientX,
			clientY: event.clientY,
			deltaY: event.deltaY
		};
		switch (mode) {
			case 1:
				newEvent.deltaY *= 16;
				break;
			case 2: newEvent.deltaY *= 100;
		}
		if (event.ctrlKey && !this._controlActive) newEvent.deltaY *= 10;
		return newEvent;
	}
};
function onPointerDown(event) {
	if (this.enabled === false) return;
	if (this._pointers.length === 0) {
		this.domElement.setPointerCapture(event.pointerId);
		this.domElement.ownerDocument.addEventListener("pointermove", this._onPointerMove);
		this.domElement.ownerDocument.addEventListener("pointerup", this._onPointerUp);
	}
	if (this._isTrackingPointer(event)) return;
	this._addPointer(event);
	if (event.pointerType === "touch") this._onTouchStart(event);
	else this._onMouseDown(event);
	if (this._cursorStyle === "grab") this.domElement.style.cursor = "grabbing";
}
function onPointerMove(event) {
	if (this.enabled === false) return;
	if (event.pointerType === "touch") this._onTouchMove(event);
	else this._onMouseMove(event);
}
function onPointerUp(event) {
	this._removePointer(event);
	switch (this._pointers.length) {
		case 0:
			this.domElement.releasePointerCapture(event.pointerId);
			this.domElement.ownerDocument.removeEventListener("pointermove", this._onPointerMove);
			this.domElement.ownerDocument.removeEventListener("pointerup", this._onPointerUp);
			this.dispatchEvent(_endEvent);
			this.state = _STATE.NONE;
			if (this._cursorStyle === "grab") this.domElement.style.cursor = "grab";
			break;
		case 1:
			const pointerId = this._pointers[0];
			const position = this._pointerPositions[pointerId];
			this._onTouchStart({
				pointerId,
				pageX: position.x,
				pageY: position.y
			});
	}
}
function onMouseDown(event) {
	let mouseAction;
	switch (event.button) {
		case 0:
			mouseAction = this.mouseButtons.LEFT;
			break;
		case 1:
			mouseAction = this.mouseButtons.MIDDLE;
			break;
		case 2:
			mouseAction = this.mouseButtons.RIGHT;
			break;
		default: mouseAction = -1;
	}
	switch (mouseAction) {
		case MOUSE.DOLLY:
			if (this.enableZoom === false) return;
			this._handleMouseDownDolly(event);
			this.state = _STATE.DOLLY;
			break;
		case MOUSE.ROTATE:
			if (event.ctrlKey || event.metaKey || event.shiftKey) {
				if (this.enablePan === false) return;
				this._handleMouseDownPan(event);
				this.state = _STATE.PAN;
			} else {
				if (this.enableRotate === false) return;
				this._handleMouseDownRotate(event);
				this.state = _STATE.ROTATE;
			}
			break;
		case MOUSE.PAN:
			if (event.ctrlKey || event.metaKey || event.shiftKey) {
				if (this.enableRotate === false) return;
				this._handleMouseDownRotate(event);
				this.state = _STATE.ROTATE;
			} else {
				if (this.enablePan === false) return;
				this._handleMouseDownPan(event);
				this.state = _STATE.PAN;
			}
			break;
		default: this.state = _STATE.NONE;
	}
	if (this.state !== _STATE.NONE) this.dispatchEvent(_startEvent);
}
function onMouseMove(event) {
	switch (this.state) {
		case _STATE.ROTATE:
			if (this.enableRotate === false) return;
			this._handleMouseMoveRotate(event);
			break;
		case _STATE.DOLLY:
			if (this.enableZoom === false) return;
			this._handleMouseMoveDolly(event);
			break;
		case _STATE.PAN:
			if (this.enablePan === false) return;
			this._handleMouseMovePan(event);
	}
}
function onMouseWheel(event) {
	if (this.enabled === false || this.enableZoom === false || this.state !== _STATE.NONE) return;
	event.preventDefault();
	this.dispatchEvent(_startEvent);
	this._handleMouseWheel(this._customWheelEvent(event));
	this.dispatchEvent(_endEvent);
}
function onKeyDown(event) {
	if (this.enabled === false) return;
	this._handleKeyDown(event);
}
function onTouchStart(event) {
	this._trackPointer(event);
	switch (this._pointers.length) {
		case 1:
			switch (this.touches.ONE) {
				case TOUCH.ROTATE:
					if (this.enableRotate === false) {
						this.state = _STATE.NONE;
						break;
					}
					this._handleTouchStartRotate(event);
					this.state = _STATE.TOUCH_ROTATE;
					break;
				case TOUCH.PAN:
					if (this.enablePan === false) {
						this.state = _STATE.NONE;
						break;
					}
					this._handleTouchStartPan(event);
					this.state = _STATE.TOUCH_PAN;
					break;
				default: this.state = _STATE.NONE;
			}
			break;
		case 2:
			switch (this.touches.TWO) {
				case TOUCH.DOLLY_PAN:
					if (this.enableZoom === false && this.enablePan === false) return;
					this._handleTouchStartDollyPan(event);
					this.state = _STATE.TOUCH_DOLLY_PAN;
					break;
				case TOUCH.DOLLY_ROTATE:
					if (this.enableZoom === false && this.enableRotate === false) return;
					this._handleTouchStartDollyRotate(event);
					this.state = _STATE.TOUCH_DOLLY_ROTATE;
					break;
				default: this.state = _STATE.NONE;
			}
			break;
		default: this.state = _STATE.NONE;
	}
	if (this.state !== _STATE.NONE) this.dispatchEvent(_startEvent);
}
function onTouchMove(event) {
	this._trackPointer(event);
	switch (this.state) {
		case _STATE.TOUCH_ROTATE:
			if (this.enableRotate === false) return;
			this._handleTouchMoveRotate(event);
			this.update();
			break;
		case _STATE.TOUCH_PAN:
			if (this.enablePan === false) return;
			this._handleTouchMovePan(event);
			this.update();
			break;
		case _STATE.TOUCH_DOLLY_PAN:
			if (this.enableZoom === false && this.enablePan === false) return;
			this._handleTouchMoveDollyPan(event);
			this.update();
			break;
		case _STATE.TOUCH_DOLLY_ROTATE:
			if (this.enableZoom === false && this.enableRotate === false) return;
			this._handleTouchMoveDollyRotate(event);
			this.update();
			break;
		default: this.state = _STATE.NONE;
	}
}
function onContextMenu(event) {
	if (this.enabled === false) return;
	event.preventDefault();
}
function interceptControlDown(event) {
	if (event.key === "Control") {
		this._controlActive = true;
		this.domElement.ownerDocument.addEventListener("keyup", this._interceptControlUp, {
			passive: true,
			capture: true
		});
	}
}
function interceptControlUp(event) {
	if (event.key === "Control") {
		this._controlActive = false;
		this.domElement.ownerDocument.removeEventListener("keyup", this._interceptControlUp, {
			passive: true,
			capture: true
		});
	}
}
// node_modules/three/examples/jsm/exporters/GLTFExporter.js
/**
* The KHR_mesh_quantization extension allows these extra attribute component types
*
* @see https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_mesh_quantization/README.md#extending-mesh-attributes
*/
var KHR_mesh_quantization_ExtraAttrTypes = {
	POSITION: [
		"byte",
		"byte normalized",
		"unsigned byte",
		"unsigned byte normalized",
		"short",
		"short normalized",
		"unsigned short",
		"unsigned short normalized"
	],
	NORMAL: ["byte normalized", "short normalized"],
	TANGENT: ["byte normalized", "short normalized"],
	TEXCOORD: [
		"byte",
		"byte normalized",
		"unsigned byte",
		"short",
		"short normalized",
		"unsigned short"
	]
};
/**
* An exporter for `glTF` 2.0.
*
* glTF (GL Transmission Format) is an [open format specification](https://github.com/KhronosGroup/glTF/tree/master/specification/2.0)
* for efficient delivery and loading of 3D content. Assets may be provided either in JSON (.gltf)
* or binary (.glb) format. External files store textures (.jpg, .png) and additional binary
* data (.bin). A glTF asset may deliver one or more scenes, including meshes, materials,
* textures, skins, skeletons, morph targets, animations, lights, and/or cameras.
*
* GLTFExporter supports the [glTF 2.0 extensions](https://github.com/KhronosGroup/glTF/tree/master/extensions/):
*
* - KHR_lights_punctual
* - KHR_materials_clearcoat
* - KHR_materials_dispersion
* - KHR_materials_emissive_strength
* - KHR_materials_ior
* - KHR_materials_iridescence
* - KHR_materials_specular
* - KHR_materials_sheen
* - KHR_materials_transmission
* - KHR_materials_unlit
* - KHR_materials_volume
* - KHR_mesh_quantization
* - KHR_texture_transform
* - EXT_materials_bump
* - EXT_mesh_gpu_instancing
* - EXT_texture_webp
*
* The following glTF 2.0 extension is supported by an external user plugin:
*
* - [KHR_materials_variants](https://github.com/takahirox/three-gltf-extensions)
*
* ```js
* const exporter = new GLTFExporter();
* const data = await exporter.parseAsync( scene, options );
* ```
*
* @three_import import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
*/
var GLTFExporter = class {
	/**
	* Constructs a new glTF exporter.
	*/
	constructor() {
		/**
		* A reference to a texture utils module.
		*
		* @type {?(WebGLTextureUtils|WebGPUTextureUtils)}
		* @default null
		*/
		this.textureUtils = null;
		this.pluginCallbacks = [];
		this.register(function(writer) {
			return new GLTFLightExtension(writer);
		});
		this.register(function(writer) {
			return new GLTFMaterialsUnlitExtension(writer);
		});
		this.register(function(writer) {
			return new GLTFMaterialsTransmissionExtension(writer);
		});
		this.register(function(writer) {
			return new GLTFMaterialsVolumeExtension(writer);
		});
		this.register(function(writer) {
			return new GLTFMaterialsIorExtension(writer);
		});
		this.register(function(writer) {
			return new GLTFMaterialsSpecularExtension(writer);
		});
		this.register(function(writer) {
			return new GLTFMaterialsClearcoatExtension(writer);
		});
		this.register(function(writer) {
			return new GLTFMaterialsDispersionExtension(writer);
		});
		this.register(function(writer) {
			return new GLTFMaterialsIridescenceExtension(writer);
		});
		this.register(function(writer) {
			return new GLTFMaterialsSheenExtension(writer);
		});
		this.register(function(writer) {
			return new GLTFMaterialsAnisotropyExtension(writer);
		});
		this.register(function(writer) {
			return new GLTFMaterialsEmissiveStrengthExtension(writer);
		});
		this.register(function(writer) {
			return new GLTFMaterialsBumpExtension(writer);
		});
		this.register(function(writer) {
			return new GLTFMeshGpuInstancing(writer);
		});
	}
	/**
	* Registers a plugin callback. This API is internally used to implement the various
	* glTF extensions but can also used by third-party code to add additional logic
	* to the exporter.
	*
	* @param {function(writer:GLTFWriter)} callback - The callback function to register.
	* @return {GLTFExporter} A reference to this exporter.
	*/
	register(callback) {
		if (this.pluginCallbacks.indexOf(callback) === -1) this.pluginCallbacks.push(callback);
		return this;
	}
	/**
	* Unregisters a plugin callback.
	*
	* @param {Function} callback - The callback function to unregister.
	* @return {GLTFExporter} A reference to this exporter.
	*/
	unregister(callback) {
		if (this.pluginCallbacks.indexOf(callback) !== -1) this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(callback), 1);
		return this;
	}
	/**
	* Sets the texture utils for this exporter. Only relevant when compressed textures have to be exported.
	*
	* Depending on whether you use {@link WebGLRenderer} or {@link WebGPURenderer}, you must inject the
	* corresponding texture utils {@link module:WebGLTextureUtils} or {@link module:WebGPUTextureUtils}.
	*
	* @param {WebGLTextureUtils|WebGPUTextureUtils} utils - The texture utils.
	* @return {GLTFExporter} A reference to this exporter.
	*/
	setTextureUtils(utils) {
		this.textureUtils = utils;
		return this;
	}
	/**
	* Parses the given scenes and generates the glTF output.
	*
	* @param {Scene|Array<Scene>} input - A scene or an array of scenes.
	* @param {GLTFExporter~OnDone} onDone - A callback function that is executed when the export has finished.
	* @param {GLTFExporter~OnError} onError - A callback function that is executed when an error happens.
	* @param {GLTFExporter~Options} options - options
	*/
	parse(input, onDone, onError, options) {
		const writer = new GLTFWriter();
		const plugins = [];
		for (let i = 0, il = this.pluginCallbacks.length; i < il; i++) plugins.push(this.pluginCallbacks[i](writer));
		writer.setPlugins(plugins);
		writer.setTextureUtils(this.textureUtils);
		writer.writeAsync(input, onDone, options).catch(onError);
	}
	/**
	* Async version of {@link GLTFExporter#parse}.
	*
	* @param {Scene|Array<Scene>} input - A scene or an array of scenes.
	* @param {GLTFExporter~Options} options - options.
	* @return {Promise<ArrayBuffer|string>} A Promise that resolved with the exported glTF data.
	*/
	parseAsync(input, options) {
		const scope = this;
		return new Promise(function(resolve, reject) {
			scope.parse(input, resolve, reject, options);
		});
	}
};
var WEBGL_CONSTANTS = {
	POINTS: 0,
	LINES: 1,
	LINE_LOOP: 2,
	LINE_STRIP: 3,
	TRIANGLES: 4,
	TRIANGLE_STRIP: 5,
	TRIANGLE_FAN: 6,
	BYTE: 5120,
	UNSIGNED_BYTE: 5121,
	SHORT: 5122,
	UNSIGNED_SHORT: 5123,
	INT: 5124,
	UNSIGNED_INT: 5125,
	FLOAT: 5126,
	ARRAY_BUFFER: 34962,
	ELEMENT_ARRAY_BUFFER: 34963,
	NEAREST: 9728,
	LINEAR: 9729,
	NEAREST_MIPMAP_NEAREST: 9984,
	LINEAR_MIPMAP_NEAREST: 9985,
	NEAREST_MIPMAP_LINEAR: 9986,
	LINEAR_MIPMAP_LINEAR: 9987,
	CLAMP_TO_EDGE: 33071,
	MIRRORED_REPEAT: 33648,
	REPEAT: 10497
};
var KHR_MESH_QUANTIZATION = "KHR_mesh_quantization";
var THREE_TO_WEBGL = {};
THREE_TO_WEBGL[NearestFilter] = WEBGL_CONSTANTS.NEAREST;
THREE_TO_WEBGL[NearestMipmapNearestFilter] = WEBGL_CONSTANTS.NEAREST_MIPMAP_NEAREST;
THREE_TO_WEBGL[NearestMipmapLinearFilter] = WEBGL_CONSTANTS.NEAREST_MIPMAP_LINEAR;
THREE_TO_WEBGL[LinearFilter] = WEBGL_CONSTANTS.LINEAR;
THREE_TO_WEBGL[LinearMipmapNearestFilter] = WEBGL_CONSTANTS.LINEAR_MIPMAP_NEAREST;
THREE_TO_WEBGL[LinearMipmapLinearFilter] = WEBGL_CONSTANTS.LINEAR_MIPMAP_LINEAR;
THREE_TO_WEBGL[ClampToEdgeWrapping] = WEBGL_CONSTANTS.CLAMP_TO_EDGE;
THREE_TO_WEBGL[RepeatWrapping] = WEBGL_CONSTANTS.REPEAT;
THREE_TO_WEBGL[MirroredRepeatWrapping] = WEBGL_CONSTANTS.MIRRORED_REPEAT;
var PATH_PROPERTIES = {
	scale: "scale",
	position: "translation",
	quaternion: "rotation",
	morphTargetInfluences: "weights"
};
var DEFAULT_SPECULAR_COLOR = new Color();
var GLB_HEADER_BYTES = 12;
var GLB_HEADER_MAGIC = 0x46546c67;
var GLB_VERSION = 2;
var GLB_CHUNK_PREFIX_BYTES = 8;
var GLB_CHUNK_TYPE_JSON = 0x4e4f534a;
var GLB_CHUNK_TYPE_BIN = 5130562;
/**
* Compare two arrays
*
* @private
* @param {Array} array1 Array 1 to compare
* @param {Array} array2 Array 2 to compare
* @return {boolean}        Returns true if both arrays are equal
*/
function equalArray(array1, array2) {
	return array1.length === array2.length && array1.every(function(element, index) {
		return element === array2[index];
	});
}
/**
* Converts a string to an ArrayBuffer.
*
* @private
* @param {string} text
* @return {ArrayBuffer}
*/
function stringToArrayBuffer(text) {
	return new TextEncoder().encode(text).buffer;
}
/**
* Is identity matrix
*
* @private
* @param {Matrix4} matrix
* @returns {boolean} Returns true, if parameter is identity matrix
*/
function isIdentityMatrix(matrix) {
	return equalArray(matrix.elements, [
		1,
		0,
		0,
		0,
		0,
		1,
		0,
		0,
		0,
		0,
		1,
		0,
		0,
		0,
		0,
		1
	]);
}
/**
* Get the min and max vectors from the given attribute
*
* @private
* @param {BufferAttribute} attribute Attribute to find the min/max in range from start to start + count
* @param {number} start Start index
* @param {number} count Range to cover
* @return {Object} Object containing the `min` and `max` values (As an array of attribute.itemSize components)
*/
function getMinMax(attribute, start, count) {
	const output = {
		min: new Array(attribute.itemSize).fill(Number.POSITIVE_INFINITY),
		max: new Array(attribute.itemSize).fill(Number.NEGATIVE_INFINITY)
	};
	for (let i = start; i < start + count; i++) for (let a = 0; a < attribute.itemSize; a++) {
		let value;
		if (attribute.itemSize > 4) value = attribute.array[i * attribute.itemSize + a];
		else {
			if (a === 0) value = attribute.getX(i);
			else if (a === 1) value = attribute.getY(i);
			else if (a === 2) value = attribute.getZ(i);
			else if (a === 3) value = attribute.getW(i);
			if (attribute.normalized === true) value = MathUtils.normalize(value, attribute.array);
		}
		output.min[a] = Math.min(output.min[a], value);
		output.max[a] = Math.max(output.max[a], value);
	}
	return output;
}
/**
* Get the required size + padding for a buffer, rounded to the next 4-byte boundary.
* https://github.com/KhronosGroup/glTF/tree/master/specification/2.0#data-alignment
*
* @private
* @param {number} bufferSize The size the original buffer. Should be an integer.
* @returns {number} new buffer size with required padding as an integer.
*
*/
function getPaddedBufferSize(bufferSize) {
	return Math.ceil(bufferSize / 4) * 4;
}
/**
* Returns a buffer aligned to 4-byte boundary.
*
* @private
* @param {ArrayBuffer} arrayBuffer Buffer to pad
* @param {number} [paddingByte=0] Should be an integer
* @returns {ArrayBuffer} The same buffer if it's already aligned to 4-byte boundary or a new buffer
*/
function getPaddedArrayBuffer(arrayBuffer, paddingByte = 0) {
	const paddedLength = getPaddedBufferSize(arrayBuffer.byteLength);
	if (paddedLength !== arrayBuffer.byteLength) {
		const array = new Uint8Array(paddedLength);
		array.set(new Uint8Array(arrayBuffer));
		if (paddingByte !== 0) for (let i = arrayBuffer.byteLength; i < paddedLength; i++) array[i] = paddingByte;
		return array.buffer;
	}
	return arrayBuffer;
}
function getCanvas() {
	if (typeof document === "undefined" && typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(1, 1);
	return document.createElement("canvas");
}
function getToBlobPromise(canvas, mimeType) {
	if (typeof OffscreenCanvas !== "undefined" && canvas instanceof OffscreenCanvas) {
		let quality;
		if (mimeType === "image/jpeg") quality = .92;
		else if (mimeType === "image/webp") quality = .8;
		return canvas.convertToBlob({
			type: mimeType,
			quality
		});
	} else return new Promise((resolve) => canvas.toBlob(resolve, mimeType));
}
/**
* Writer
*
* @private
*/
var GLTFWriter = class {
	constructor() {
		this.plugins = [];
		this.options = {};
		this.pending = [];
		this.buffers = [];
		this.byteOffset = 0;
		this.buffers = [];
		this.nodeMap = /* @__PURE__ */ new Map();
		this.skins = [];
		this.extensionsUsed = {};
		this.extensionsRequired = {};
		this.uids = /* @__PURE__ */ new Map();
		this.uid = 0;
		this.json = { asset: {
			version: "2.0",
			generator: "THREE.GLTFExporter r187"
		} };
		this.cache = {
			meshes: /* @__PURE__ */ new Map(),
			attributes: /* @__PURE__ */ new Map(),
			attributesNormalized: /* @__PURE__ */ new Map(),
			materials: /* @__PURE__ */ new Map(),
			textures: /* @__PURE__ */ new Map(),
			images: /* @__PURE__ */ new Map(),
			normalMaps: /* @__PURE__ */ new Map()
		};
		this.textureUtils = null;
	}
	setPlugins(plugins) {
		this.plugins = plugins;
	}
	setTextureUtils(utils) {
		this.textureUtils = utils;
	}
	/**
	* Parse scenes and generate GLTF output
	*
	* @param {Scene|Array<Scene>} input Scene or Array of THREE.Scenes
	* @param {Function} onDone Callback on completed
	* @param {Object} options options
	*/
	async writeAsync(input, onDone, options = {}) {
		this.options = Object.assign({
			binary: false,
			trs: false,
			onlyVisible: true,
			maxTextureSize: 1e400,
			animations: [],
			includeCustomExtensions: false,
			copyright: null
		}, options);
		if (this.options.animations.length > 0) this.options.trs = true;
		await this.processInputAsync(input);
		await Promise.all(this.pending);
		const writer = this;
		const buffers = writer.buffers;
		const json = writer.json;
		options = writer.options;
		const extensionsUsed = writer.extensionsUsed;
		const extensionsRequired = writer.extensionsRequired;
		const blob = new Blob(buffers, { type: "application/octet-stream" });
		const extensionsUsedList = Object.keys(extensionsUsed);
		const extensionsRequiredList = Object.keys(extensionsRequired);
		if (extensionsUsedList.length > 0) json.extensionsUsed = extensionsUsedList;
		if (extensionsRequiredList.length > 0) json.extensionsRequired = extensionsRequiredList;
		if (json.buffers && json.buffers.length > 0) json.buffers[0].byteLength = blob.size;
		if (options.copyright) json.asset.copyright = options.copyright;
		if (options.binary === true) {
			const reader = new FileReader();
			reader.readAsArrayBuffer(blob);
			reader.onloadend = function() {
				const binaryChunk = getPaddedArrayBuffer(reader.result);
				const binaryChunkPrefix = new DataView(new ArrayBuffer(GLB_CHUNK_PREFIX_BYTES));
				binaryChunkPrefix.setUint32(0, binaryChunk.byteLength, true);
				binaryChunkPrefix.setUint32(4, GLB_CHUNK_TYPE_BIN, true);
				const jsonChunk = getPaddedArrayBuffer(stringToArrayBuffer(JSON.stringify(json)), 32);
				const jsonChunkPrefix = new DataView(new ArrayBuffer(GLB_CHUNK_PREFIX_BYTES));
				jsonChunkPrefix.setUint32(0, jsonChunk.byteLength, true);
				jsonChunkPrefix.setUint32(4, GLB_CHUNK_TYPE_JSON, true);
				const header = new ArrayBuffer(GLB_HEADER_BYTES);
				const headerView = new DataView(header);
				headerView.setUint32(0, GLB_HEADER_MAGIC, true);
				headerView.setUint32(4, GLB_VERSION, true);
				const totalByteLength = GLB_HEADER_BYTES + jsonChunkPrefix.byteLength + jsonChunk.byteLength + binaryChunkPrefix.byteLength + binaryChunk.byteLength;
				headerView.setUint32(8, totalByteLength, true);
				const glbBlob = new Blob([
					header,
					jsonChunkPrefix,
					jsonChunk,
					binaryChunkPrefix,
					binaryChunk
				], { type: "application/octet-stream" });
				const glbReader = new FileReader();
				glbReader.readAsArrayBuffer(glbBlob);
				glbReader.onloadend = function() {
					onDone(glbReader.result);
				};
			};
		} else if (json.buffers && json.buffers.length > 0) {
			const reader = new FileReader();
			reader.readAsDataURL(blob);
			reader.onloadend = function() {
				const base64data = reader.result;
				json.buffers[0].uri = base64data;
				onDone(json);
			};
		} else onDone(json);
	}
	/**
	* Serializes a userData.
	*
	* @param {THREE.Object3D|THREE.Material|THREE.BufferGeometry|THREE.AnimationClip} object
	* @param {Object} objectDef
	*/
	serializeUserData(object, objectDef) {
		if (Object.keys(object.userData).length === 0) return;
		const options = this.options;
		const extensionsUsed = this.extensionsUsed;
		try {
			const json = JSON.parse(JSON.stringify(object.userData));
			if (options.includeCustomExtensions && json.gltfExtensions) {
				if (objectDef.extensions === void 0) objectDef.extensions = {};
				for (const extensionName in json.gltfExtensions) {
					objectDef.extensions[extensionName] = json.gltfExtensions[extensionName];
					extensionsUsed[extensionName] = true;
				}
				delete json.gltfExtensions;
			}
			if (Object.keys(json).length > 0) objectDef.extras = json;
		} catch (error) {
			console.warn("THREE.GLTFExporter: userData of '" + object.name + "' won't be serialized because of JSON.stringify error - " + error.message);
		}
	}
	/**
	* Returns ids for buffer attributes.
	*
	* @param {Object} attribute
	* @param {boolean} [isRelativeCopy=false]
	* @return {number} An integer
	*/
	getUID(attribute, isRelativeCopy = false) {
		if (this.uids.has(attribute) === false) {
			const uids = /* @__PURE__ */ new Map();
			uids.set(true, this.uid++);
			uids.set(false, this.uid++);
			this.uids.set(attribute, uids);
		}
		return this.uids.get(attribute).get(isRelativeCopy);
	}
	/**
	* Checks if normal attribute values are normalized.
	*
	* @param {BufferAttribute} normal
	* @returns {boolean}
	*/
	isNormalizedNormalAttribute(normal) {
		if (this.cache.attributesNormalized.has(normal)) return false;
		const v = new Vector3();
		for (let i = 0, il = normal.count; i < il; i++) if (Math.abs(v.fromBufferAttribute(normal, i).length() - 1) > 5e-4) return false;
		return true;
	}
	/**
	* Creates normalized normal buffer attribute.
	*
	* @param {BufferAttribute} normal
	* @returns {BufferAttribute}
	*
	*/
	createNormalizedNormalAttribute(normal) {
		const cache = this.cache;
		if (cache.attributesNormalized.has(normal)) return cache.attributesNormalized.get(normal);
		const attribute = normal.clone();
		const v = new Vector3();
		for (let i = 0, il = attribute.count; i < il; i++) {
			v.fromBufferAttribute(attribute, i);
			if (v.x === 0 && v.y === 0 && v.z === 0) v.setX(1);
			else v.normalize();
			attribute.setXYZ(i, v.x, v.y, v.z);
		}
		cache.attributesNormalized.set(normal, attribute);
		return attribute;
	}
	/**
	* Applies a texture transform, if present, to the map definition. Requires
	* the KHR_texture_transform extension.
	*
	* @param {Object} mapDef
	* @param {THREE.Texture} texture
	*/
	applyTextureTransform(mapDef, texture) {
		let didTransform = false;
		const transformDef = {};
		if (texture.offset.x !== 0 || texture.offset.y !== 0) {
			transformDef.offset = texture.offset.toArray();
			didTransform = true;
		}
		if (texture.rotation !== 0) {
			transformDef.rotation = texture.rotation;
			didTransform = true;
		}
		if (texture.repeat.x !== 1 || texture.repeat.y !== 1) {
			transformDef.scale = texture.repeat.toArray();
			didTransform = true;
		}
		if (didTransform) {
			mapDef.extensions = mapDef.extensions || {};
			mapDef.extensions["KHR_texture_transform"] = transformDef;
			this.extensionsUsed["KHR_texture_transform"] = true;
		}
	}
	async buildMetalRoughTextureAsync(metalnessMap, roughnessMap) {
		if (metalnessMap === roughnessMap) return metalnessMap;
		function getEncodingConversion(map) {
			if (map.colorSpace === "srgb") return function SRGBToLinear(c) {
				return c < .04045 ? c * .0773993808 : Math.pow(c * .9478672986 + .0521327014, 2.4);
			};
			return function LinearToLinear(c) {
				return c;
			};
		}
		if (metalnessMap instanceof CompressedTexture) metalnessMap = await this.decompressTextureAsync(metalnessMap);
		if (roughnessMap instanceof CompressedTexture) roughnessMap = await this.decompressTextureAsync(roughnessMap);
		const metalness = metalnessMap ? metalnessMap.image : null;
		const roughness = roughnessMap ? roughnessMap.image : null;
		const width = Math.max(metalness ? metalness.width : 0, roughness ? roughness.width : 0);
		const height = Math.max(metalness ? metalness.height : 0, roughness ? roughness.height : 0);
		const canvas = getCanvas();
		canvas.width = width;
		canvas.height = height;
		const context = canvas.getContext("2d", { willReadFrequently: true });
		context.fillStyle = "#00ffff";
		context.fillRect(0, 0, width, height);
		const composite = context.getImageData(0, 0, width, height);
		if (metalness) {
			context.drawImage(metalness, 0, 0, width, height);
			const convert = getEncodingConversion(metalnessMap);
			const data = context.getImageData(0, 0, width, height).data;
			for (let i = 2; i < data.length; i += 4) composite.data[i] = convert(data[i] / 256) * 256;
		}
		if (roughness) {
			context.drawImage(roughness, 0, 0, width, height);
			const convert = getEncodingConversion(roughnessMap);
			const data = context.getImageData(0, 0, width, height).data;
			for (let i = 1; i < data.length; i += 4) composite.data[i] = convert(data[i] / 256) * 256;
		}
		context.putImageData(composite, 0, 0);
		const texture = (metalnessMap || roughnessMap).clone();
		texture.source = new TextureSource(canvas);
		texture.colorSpace = "";
		texture.channel = (metalnessMap || roughnessMap).channel;
		if (metalnessMap && roughnessMap && metalnessMap.channel !== roughnessMap.channel) console.warn("THREE.GLTFExporter: UV channels for metalnessMap and roughnessMap textures must match.");
		console.warn("THREE.GLTFExporter: Merged metalnessMap and roughnessMap textures.");
		return texture;
	}
	/**
	* Builds a copy of the given normal map with the red and/or green channels
	* inverted (`color = 255 - color`). This is used to bake the sign of
	* `material.normalScale` and the tangent-space convention into the texture,
	* since glTF only supports OpenGL-style normal maps with a univariate,
	* positive scale.
	*
	* @param {THREE.Texture} normalMap The source normal map.
	* @param {boolean} flipX Whether to invert the red channel (normal X).
	* @param {boolean} flipY Whether to invert the green channel (normal Y).
	* @return {Promise<THREE.Texture>} The derived normal map texture.
	*/
	async buildNormalMapTextureAsync(normalMap, flipX, flipY) {
		if (normalMap instanceof CompressedTexture) normalMap = await this.decompressTextureAsync(normalMap);
		const image = normalMap.image;
		const canvas = getCanvas();
		canvas.width = image.width;
		canvas.height = image.height;
		const context = canvas.getContext("2d", { willReadFrequently: true });
		context.drawImage(image, 0, 0, canvas.width, canvas.height);
		const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
		const data = imageData.data;
		for (let i = 0; i < data.length; i += 4) {
			if (flipX) data[i + 0] = 255 - data[i + 0];
			if (flipY) data[i + 1] = 255 - data[i + 1];
		}
		context.putImageData(imageData, 0, 0);
		const texture = normalMap.clone();
		texture.source = new TextureSource(canvas);
		return texture;
	}
	async decompressTextureAsync(texture, maxTextureSize = 1e400) {
		if (this.textureUtils === null) throw new Error("THREE.GLTFExporter: setTextureUtils() must be called to process compressed textures.");
		return await this.textureUtils.decompress(texture, maxTextureSize);
	}
	/**
	* Process a buffer to append to the default one.
	* @param {ArrayBuffer} buffer
	* @return {0}
	*/
	processBuffer(buffer) {
		const json = this.json;
		const buffers = this.buffers;
		if (!json.buffers) json.buffers = [{ byteLength: 0 }];
		buffers.push(buffer);
		return 0;
	}
	/**
	* Process and generate a BufferView
	* @param {BufferAttribute} attribute
	* @param {number} componentType
	* @param {number} start
	* @param {number} count
	* @param {number} [target] Target usage of the BufferView
	* @return {Object}
	*/
	processBufferView(attribute, componentType, start, count, target) {
		const json = this.json;
		if (!json.bufferViews) json.bufferViews = [];
		let componentSize;
		switch (componentType) {
			case WEBGL_CONSTANTS.BYTE:
			case WEBGL_CONSTANTS.UNSIGNED_BYTE:
				componentSize = 1;
				break;
			case WEBGL_CONSTANTS.SHORT:
			case WEBGL_CONSTANTS.UNSIGNED_SHORT:
				componentSize = 2;
				break;
			default: componentSize = 4;
		}
		let byteStride = attribute.itemSize * componentSize;
		if (target === WEBGL_CONSTANTS.ARRAY_BUFFER) byteStride = Math.ceil(byteStride / 4) * 4;
		const byteLength = getPaddedBufferSize(count * byteStride);
		const dataView = new DataView(new ArrayBuffer(byteLength));
		let offset = 0;
		for (let i = start; i < start + count; i++) {
			for (let a = 0; a < attribute.itemSize; a++) {
				let value;
				if (attribute.itemSize > 4) value = attribute.array[i * attribute.itemSize + a];
				else {
					if (a === 0) value = attribute.getX(i);
					else if (a === 1) value = attribute.getY(i);
					else if (a === 2) value = attribute.getZ(i);
					else if (a === 3) value = attribute.getW(i);
					if (attribute.normalized === true) value = MathUtils.normalize(value, attribute.array);
				}
				if (componentType === WEBGL_CONSTANTS.FLOAT) dataView.setFloat32(offset, value, true);
				else if (componentType === WEBGL_CONSTANTS.INT) dataView.setInt32(offset, value, true);
				else if (componentType === WEBGL_CONSTANTS.UNSIGNED_INT) dataView.setUint32(offset, value, true);
				else if (componentType === WEBGL_CONSTANTS.SHORT) dataView.setInt16(offset, value, true);
				else if (componentType === WEBGL_CONSTANTS.UNSIGNED_SHORT) dataView.setUint16(offset, value, true);
				else if (componentType === WEBGL_CONSTANTS.BYTE) dataView.setInt8(offset, value);
				else if (componentType === WEBGL_CONSTANTS.UNSIGNED_BYTE) dataView.setUint8(offset, value);
				offset += componentSize;
			}
			if (offset % byteStride !== 0) offset += byteStride - offset % byteStride;
		}
		const bufferViewDef = {
			buffer: this.processBuffer(dataView.buffer),
			byteOffset: this.byteOffset,
			byteLength
		};
		if (target !== void 0) bufferViewDef.target = target;
		if (target === WEBGL_CONSTANTS.ARRAY_BUFFER) bufferViewDef.byteStride = byteStride;
		this.byteOffset += byteLength;
		json.bufferViews.push(bufferViewDef);
		return {
			id: json.bufferViews.length - 1,
			byteLength: 0
		};
	}
	/**
	* Process and generate a BufferView from an image Blob.
	* @param {Blob} blob
	* @return {Promise<number>} An integer
	*/
	processBufferViewImage(blob) {
		const writer = this;
		const json = writer.json;
		if (!json.bufferViews) json.bufferViews = [];
		return new Promise(function(resolve) {
			const reader = new FileReader();
			reader.readAsArrayBuffer(blob);
			reader.onloadend = function() {
				const buffer = getPaddedArrayBuffer(reader.result);
				const bufferViewDef = {
					buffer: writer.processBuffer(buffer),
					byteOffset: writer.byteOffset,
					byteLength: buffer.byteLength
				};
				writer.byteOffset += buffer.byteLength;
				resolve(json.bufferViews.push(bufferViewDef) - 1);
			};
		});
	}
	/**
	* Process attribute to generate an accessor
	* @param {BufferAttribute} attribute Attribute to process
	* @param {?BufferGeometry} [geometry] Geometry used for truncated draw range
	* @param {number} [start=0]
	* @param {number} [count=Infinity]
	* @return {?number} Index of the processed accessor on the "accessors" array
	*/
	processAccessor(attribute, geometry, start, count) {
		const json = this.json;
		const types = {
			1: "SCALAR",
			2: "VEC2",
			3: "VEC3",
			4: "VEC4",
			9: "MAT3",
			16: "MAT4"
		};
		let componentType;
		if (attribute.array.constructor === Float32Array) componentType = WEBGL_CONSTANTS.FLOAT;
		else if (attribute.array.constructor === Int32Array) componentType = WEBGL_CONSTANTS.INT;
		else if (attribute.array.constructor === Uint32Array) componentType = WEBGL_CONSTANTS.UNSIGNED_INT;
		else if (attribute.array.constructor === Int16Array) componentType = WEBGL_CONSTANTS.SHORT;
		else if (attribute.array.constructor === Uint16Array) componentType = WEBGL_CONSTANTS.UNSIGNED_SHORT;
		else if (attribute.array.constructor === Int8Array) componentType = WEBGL_CONSTANTS.BYTE;
		else if (attribute.array.constructor === Uint8Array) componentType = WEBGL_CONSTANTS.UNSIGNED_BYTE;
		else throw new Error("THREE.GLTFExporter: Unsupported bufferAttribute component type: " + attribute.array.constructor.name);
		if (start === void 0) start = 0;
		if (count === void 0 || count === 1e400) count = attribute.count;
		if (count === 0) return null;
		const minMax = getMinMax(attribute, start, count);
		let bufferViewTarget;
		if (geometry !== void 0) bufferViewTarget = attribute === geometry.index ? WEBGL_CONSTANTS.ELEMENT_ARRAY_BUFFER : WEBGL_CONSTANTS.ARRAY_BUFFER;
		const bufferView = this.processBufferView(attribute, componentType, start, count, bufferViewTarget);
		const accessorDef = {
			bufferView: bufferView.id,
			byteOffset: bufferView.byteOffset,
			componentType,
			count,
			max: minMax.max,
			min: minMax.min,
			type: types[attribute.itemSize]
		};
		if (attribute.normalized === true) accessorDef.normalized = true;
		if (!json.accessors) json.accessors = [];
		return json.accessors.push(accessorDef) - 1;
	}
	/**
	* Process image
	* @param {Image} image to process
	* @param {number} format Identifier of the format (RGBAFormat)
	* @param {boolean} flipY before writing out the image
	* @param {string} mimeType export format
	* @return {number}     Index of the processed texture in the "images" array
	*/
	processImage(image, format, flipY, mimeType = "image/png") {
		if (image !== null) {
			const writer = this;
			const cache = writer.cache;
			const json = writer.json;
			const options = writer.options;
			const pending = writer.pending;
			if (!cache.images.has(image)) cache.images.set(image, {});
			const cachedImages = cache.images.get(image);
			const key = mimeType + ":flipY/" + flipY.toString();
			if (cachedImages[key] !== void 0) return cachedImages[key];
			if (!json.images) json.images = [];
			const imageDef = { mimeType };
			const canvas = getCanvas();
			canvas.width = Math.min(image.width, options.maxTextureSize);
			canvas.height = Math.min(image.height, options.maxTextureSize);
			const ctx = canvas.getContext("2d", { willReadFrequently: true });
			if (flipY === true) {
				ctx.translate(0, canvas.height);
				ctx.scale(1, -1);
			}
			if (image.data !== void 0) {
				if (format !== 1023) console.error("GLTFExporter: Only RGBAFormat is supported.", format);
				if (image.width > options.maxTextureSize || image.height > options.maxTextureSize) console.warn("GLTFExporter: Image size is bigger than maxTextureSize", image);
				const data = new Uint8ClampedArray(image.height * image.width * 4);
				for (let i = 0; i < data.length; i += 4) {
					data[i + 0] = image.data[i + 0];
					data[i + 1] = image.data[i + 1];
					data[i + 2] = image.data[i + 2];
					data[i + 3] = image.data[i + 3];
				}
				ctx.putImageData(new ImageData(data, image.width, image.height), 0, 0);
			} else if (typeof HTMLImageElement !== "undefined" && image instanceof HTMLImageElement || typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement || typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap || typeof OffscreenCanvas !== "undefined" && image instanceof OffscreenCanvas) ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
			else throw new Error("THREE.GLTFExporter: Invalid image type. Use HTMLImageElement, HTMLCanvasElement, ImageBitmap or OffscreenCanvas.");
			if (options.binary === true) pending.push(getToBlobPromise(canvas, mimeType).then((blob) => writer.processBufferViewImage(blob)).then((bufferViewIndex) => {
				imageDef.bufferView = bufferViewIndex;
			}));
			else imageDef.uri = ImageUtils.getDataURL(canvas, mimeType);
			const index = json.images.push(imageDef) - 1;
			cachedImages[key] = index;
			return index;
		} else throw new Error("THREE.GLTFExporter: No valid image data found. Unable to process texture.");
	}
	/**
	* Process sampler
	* @param {Texture} map Texture to process
	* @return {number}      Index of the processed texture in the "samplers" array
	*/
	processSampler(map) {
		const json = this.json;
		if (!json.samplers) json.samplers = [];
		const samplerDef = {
			magFilter: THREE_TO_WEBGL[map.magFilter],
			minFilter: THREE_TO_WEBGL[map.minFilter],
			wrapS: THREE_TO_WEBGL[map.wrapS],
			wrapT: THREE_TO_WEBGL[map.wrapT]
		};
		return json.samplers.push(samplerDef) - 1;
	}
	/**
	* Process texture
	* @param {Texture} map Map to process
	* @return {Promise<number>} Index of the processed texture in the "textures" array
	*/
	async processTextureAsync(map) {
		const options = this.options;
		const cache = this.cache;
		const json = this.json;
		if (cache.textures.has(map)) return cache.textures.get(map);
		if (!json.textures) json.textures = [];
		if (map instanceof CompressedTexture) map = await this.decompressTextureAsync(map, options.maxTextureSize);
		const mimeType = map.userData.mimeType;
		const imageIndex = this.processImage(map.image, map.format, map.flipY, mimeType);
		const textureDef = { sampler: this.processSampler(map) };
		if (mimeType === "image/webp") {
			textureDef.extensions = textureDef.extensions || {};
			textureDef.extensions["EXT_texture_webp"] = { source: imageIndex };
			this.extensionsUsed["EXT_texture_webp"] = true;
			this.extensionsRequired["EXT_texture_webp"] = true;
		} else textureDef.source = imageIndex;
		if (map.name) textureDef.name = map.name;
		await this._invokeAllAsync(async function(ext) {
			ext.writeTexture && await ext.writeTexture(map, textureDef);
		});
		const index = json.textures.push(textureDef) - 1;
		cache.textures.set(map, index);
		return index;
	}
	/**
	* Process material
	* @param {THREE.Material} material Material to process
	* @param {THREE.BufferGeometry} [geometry] Geometry the material is used with.
	* @return {Promise<?number>} Index of the processed material in the "materials" array
	*/
	async processMaterialAsync(material, geometry) {
		const cache = this.cache;
		const json = this.json;
		const hasTangent = geometry !== void 0 && geometry.hasAttribute("tangent");
		const cacheKey = material.normalMap ? material.uuid + ":" + hasTangent : material.uuid;
		if (cache.materials.has(cacheKey)) return cache.materials.get(cacheKey);
		if (material.isShaderMaterial) {
			console.warn("GLTFExporter: THREE.ShaderMaterial not supported.");
			return null;
		}
		if (!json.materials) json.materials = [];
		const materialDef = { pbrMetallicRoughness: {} };
		if (material.isMeshStandardMaterial !== true && material.isMeshBasicMaterial !== true) console.warn("GLTFExporter: Use MeshStandardMaterial or MeshBasicMaterial for best results.");
		const color = material.color.toArray().concat([material.opacity]);
		if (!equalArray(color, [
			1,
			1,
			1,
			1
		])) materialDef.pbrMetallicRoughness.baseColorFactor = color;
		if (material.isMeshStandardMaterial) {
			materialDef.pbrMetallicRoughness.metallicFactor = material.metalness;
			materialDef.pbrMetallicRoughness.roughnessFactor = material.roughness;
		} else {
			materialDef.pbrMetallicRoughness.metallicFactor = 0;
			materialDef.pbrMetallicRoughness.roughnessFactor = 1;
		}
		if (material.metalnessMap || material.roughnessMap) {
			const metalRoughTexture = await this.buildMetalRoughTextureAsync(material.metalnessMap, material.roughnessMap);
			const metalRoughMapDef = {
				index: await this.processTextureAsync(metalRoughTexture),
				texCoord: metalRoughTexture.channel
			};
			this.applyTextureTransform(metalRoughMapDef, metalRoughTexture);
			materialDef.pbrMetallicRoughness.metallicRoughnessTexture = metalRoughMapDef;
		}
		if (material.map) {
			const baseColorMapDef = {
				index: await this.processTextureAsync(material.map),
				texCoord: material.map.channel
			};
			this.applyTextureTransform(baseColorMapDef, material.map);
			materialDef.pbrMetallicRoughness.baseColorTexture = baseColorMapDef;
		}
		if (material.emissive) {
			const emissive = material.emissive;
			if (Math.max(emissive.r, emissive.g, emissive.b) > 0) materialDef.emissiveFactor = material.emissive.toArray();
			if (material.emissiveMap) {
				const emissiveMapDef = {
					index: await this.processTextureAsync(material.emissiveMap),
					texCoord: material.emissiveMap.channel
				};
				this.applyTextureTransform(emissiveMapDef, material.emissiveMap);
				materialDef.emissiveTexture = emissiveMapDef;
			}
		}
		if (material.normalMap) {
			const normalScale = material.normalScale;
			const flipX = normalScale.x < 0;
			const flipY = hasTangent ? normalScale.y < 0 : normalScale.y > 0;
			let normalMap = material.normalMap;
			if (flipX || flipY) {
				if (cache.normalMaps.has(material.normalMap) === false) cache.normalMaps.set(material.normalMap, {});
				const cachedVariants = cache.normalMaps.get(material.normalMap);
				const cacheKey = `${flipX}:${flipY}`;
				if (cachedVariants[cacheKey] === void 0) cachedVariants[cacheKey] = await this.buildNormalMapTextureAsync(material.normalMap, flipX, flipY);
				normalMap = cachedVariants[cacheKey];
			}
			const normalMapDef = {
				index: await this.processTextureAsync(normalMap),
				texCoord: material.normalMap.channel
			};
			if (Math.abs(normalScale.x) !== 1) normalMapDef.scale = Math.abs(normalScale.x);
			this.applyTextureTransform(normalMapDef, material.normalMap);
			materialDef.normalTexture = normalMapDef;
		}
		if (material.aoMap) {
			const occlusionMapDef = {
				index: await this.processTextureAsync(material.aoMap),
				texCoord: material.aoMap.channel
			};
			if (material.aoMapIntensity !== 1) occlusionMapDef.strength = material.aoMapIntensity;
			this.applyTextureTransform(occlusionMapDef, material.aoMap);
			materialDef.occlusionTexture = occlusionMapDef;
		}
		if (material.transparent) materialDef.alphaMode = "BLEND";
		else if (material.alphaTest > 0) {
			materialDef.alphaMode = "MASK";
			materialDef.alphaCutoff = material.alphaTest;
		}
		if (material.side === 2) materialDef.doubleSided = true;
		if (material.name !== "") materialDef.name = material.name;
		this.serializeUserData(material, materialDef);
		await this._invokeAllAsync(async function(ext) {
			ext.writeMaterialAsync && await ext.writeMaterialAsync(material, materialDef);
		});
		const index = json.materials.push(materialDef) - 1;
		cache.materials.set(cacheKey, index);
		return index;
	}
	/**
	* Process mesh
	* @param {THREE.Mesh} mesh Mesh to process
	* @return {Promise<?number>} Index of the processed mesh in the "meshes" array
	*/
	async processMeshAsync(mesh) {
		const cache = this.cache;
		const json = this.json;
		const meshCacheKeyParts = [mesh.geometry.uuid];
		if (Array.isArray(mesh.material)) for (let i = 0, l = mesh.material.length; i < l; i++) meshCacheKeyParts.push(mesh.material[i].uuid);
		else meshCacheKeyParts.push(mesh.material.uuid);
		const meshCacheKey = meshCacheKeyParts.join(":");
		if (cache.meshes.has(meshCacheKey)) return cache.meshes.get(meshCacheKey);
		const geometry = mesh.geometry;
		let mode;
		if (mesh.isLineSegments) mode = WEBGL_CONSTANTS.LINES;
		else if (mesh.isLineLoop) mode = WEBGL_CONSTANTS.LINE_LOOP;
		else if (mesh.isLine) mode = WEBGL_CONSTANTS.LINE_STRIP;
		else if (mesh.isPoints) mode = WEBGL_CONSTANTS.POINTS;
		else mode = mesh.material.wireframe ? WEBGL_CONSTANTS.LINES : WEBGL_CONSTANTS.TRIANGLES;
		const meshDef = {};
		const attributes = {};
		const primitives = [];
		const targets = [];
		const nameConversion = {
			uv: "TEXCOORD_0",
			uv1: "TEXCOORD_1",
			uv2: "TEXCOORD_2",
			uv3: "TEXCOORD_3",
			color: "COLOR_0",
			skinWeight: "WEIGHTS_0",
			skinIndex: "JOINTS_0"
		};
		const originalNormal = geometry.getAttribute("normal");
		if (originalNormal !== void 0 && !this.isNormalizedNormalAttribute(originalNormal)) {
			console.warn("THREE.GLTFExporter: Creating normalized normal attribute from the non-normalized one.");
			geometry.setAttribute("normal", this.createNormalizedNormalAttribute(originalNormal));
		}
		let modifiedAttribute = null;
		for (let attributeName in geometry.attributes) {
			if (attributeName.slice(0, 5) === "morph") continue;
			const attribute = geometry.attributes[attributeName];
			attributeName = nameConversion[attributeName] || attributeName.toUpperCase();
			if (!/^(POSITION|NORMAL|TANGENT|TEXCOORD_\d+|COLOR_\d+|JOINTS_\d+|WEIGHTS_\d+)$/.test(attributeName) && !attributeName.startsWith("_")) attributeName = "_" + attributeName;
			if (cache.attributes.has(this.getUID(attribute))) {
				attributes[attributeName] = cache.attributes.get(this.getUID(attribute));
				continue;
			}
			modifiedAttribute = null;
			const array = attribute.array;
			if (attributeName === "JOINTS_0" && !(array instanceof Uint16Array) && !(array instanceof Uint8Array)) {
				console.warn("GLTFExporter: Attribute \"skinIndex\" converted to type UNSIGNED_SHORT.");
				modifiedAttribute = GLTFExporter.Utils.toTypedBufferAttribute(attribute, Uint16Array);
			} else if ((array instanceof Uint32Array || array instanceof Int32Array) && !attributeName.startsWith("_")) {
				console.warn(`GLTFExporter: Attribute "${attributeName}" converted to type FLOAT.`);
				modifiedAttribute = GLTFExporter.Utils.toTypedBufferAttribute(attribute, Float32Array);
			}
			const accessor = this.processAccessor(modifiedAttribute || attribute, geometry);
			if (accessor !== null) {
				if (!attributeName.startsWith("_")) this.detectMeshQuantization(attributeName, attribute);
				attributes[attributeName] = accessor;
				cache.attributes.set(this.getUID(attribute), accessor);
			}
		}
		if (originalNormal !== void 0) geometry.setAttribute("normal", originalNormal);
		if (Object.keys(attributes).length === 0) return null;
		if (mesh.morphTargetInfluences !== void 0 && mesh.morphTargetInfluences.length > 0) {
			const weights = [];
			const targetNames = [];
			const reverseDictionary = {};
			if (mesh.morphTargetDictionary !== void 0) for (const key in mesh.morphTargetDictionary) reverseDictionary[mesh.morphTargetDictionary[key]] = key;
			for (let i = 0; i < mesh.morphTargetInfluences.length; ++i) {
				const target = {};
				let warned = false;
				for (const attributeName in geometry.morphAttributes) {
					if (attributeName !== "position" && attributeName !== "normal") {
						if (!warned) {
							console.warn("GLTFExporter: Only POSITION and NORMAL morph are supported.");
							warned = true;
						}
						continue;
					}
					const attribute = geometry.morphAttributes[attributeName][i];
					const gltfAttributeName = attributeName.toUpperCase();
					const baseAttribute = geometry.attributes[attributeName];
					if (cache.attributes.has(this.getUID(attribute, true))) {
						target[gltfAttributeName] = cache.attributes.get(this.getUID(attribute, true));
						continue;
					}
					const relativeAttribute = attribute.clone();
					if (!geometry.morphTargetsRelative) for (let j = 0, jl = attribute.count; j < jl; j++) for (let a = 0; a < attribute.itemSize; a++) {
						if (a === 0) relativeAttribute.setX(j, attribute.getX(j) - baseAttribute.getX(j));
						if (a === 1) relativeAttribute.setY(j, attribute.getY(j) - baseAttribute.getY(j));
						if (a === 2) relativeAttribute.setZ(j, attribute.getZ(j) - baseAttribute.getZ(j));
						if (a === 3) relativeAttribute.setW(j, attribute.getW(j) - baseAttribute.getW(j));
					}
					target[gltfAttributeName] = this.processAccessor(relativeAttribute, geometry);
					cache.attributes.set(this.getUID(baseAttribute, true), target[gltfAttributeName]);
				}
				targets.push(target);
				weights.push(mesh.morphTargetInfluences[i]);
				if (mesh.morphTargetDictionary !== void 0) targetNames.push(reverseDictionary[i]);
			}
			meshDef.weights = weights;
			if (targetNames.length > 0) {
				meshDef.extras = {};
				meshDef.extras.targetNames = targetNames;
			}
		}
		const isMultiMaterial = Array.isArray(mesh.material);
		if (isMultiMaterial && geometry.groups.length === 0) return null;
		let didForceIndices = false;
		if (isMultiMaterial && geometry.index === null) {
			const indices = [];
			for (let i = 0, il = geometry.attributes.position.count; i < il; i++) indices[i] = i;
			geometry.setIndex(indices);
			didForceIndices = true;
		}
		const materials = isMultiMaterial ? mesh.material : [mesh.material];
		const groups = isMultiMaterial ? geometry.groups : [{
			materialIndex: 0,
			start: void 0,
			count: void 0
		}];
		for (let i = 0, il = groups.length; i < il; i++) {
			const primitive = {
				mode,
				attributes
			};
			this.serializeUserData(geometry, primitive);
			if (targets.length > 0) primitive.targets = targets;
			if (geometry.index !== null) {
				let cacheKey = this.getUID(geometry.index);
				if (groups[i].start !== void 0 || groups[i].count !== void 0) cacheKey += ":" + groups[i].start + ":" + groups[i].count;
				if (cache.attributes.has(cacheKey)) primitive.indices = cache.attributes.get(cacheKey);
				else {
					primitive.indices = this.processAccessor(geometry.index, geometry, groups[i].start, groups[i].count);
					cache.attributes.set(cacheKey, primitive.indices);
				}
				if (primitive.indices === null) delete primitive.indices;
			}
			const material = await this.processMaterialAsync(materials[groups[i].materialIndex], geometry);
			if (material !== null) primitive.material = material;
			primitives.push(primitive);
		}
		if (didForceIndices === true) geometry.setIndex(null);
		meshDef.primitives = primitives;
		if (!json.meshes) json.meshes = [];
		await this._invokeAllAsync(function(ext) {
			ext.writeMesh && ext.writeMesh(mesh, meshDef);
		});
		const index = json.meshes.push(meshDef) - 1;
		cache.meshes.set(meshCacheKey, index);
		return index;
	}
	/**
	* If a vertex attribute with a
	* [non-standard data type](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#meshes-overview)
	* is used, it is checked whether it is a valid data type according to the
	* [KHR_mesh_quantization](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_mesh_quantization/README.md)
	* extension.
	* In this case the extension is automatically added to the list of used extensions.
	*
	* @param {string} attributeName
	* @param {THREE.BufferAttribute} attribute
	*/
	detectMeshQuantization(attributeName, attribute) {
		if (this.extensionsUsed[KHR_MESH_QUANTIZATION]) return;
		let attrType = void 0;
		switch (attribute.array.constructor) {
			case Int8Array:
				attrType = "byte";
				break;
			case Uint8Array:
				attrType = "unsigned byte";
				break;
			case Int16Array:
				attrType = "short";
				break;
			case Uint16Array:
				attrType = "unsigned short";
				break;
			default: return;
		}
		if (attribute.normalized) attrType += " normalized";
		const attrNamePrefix = attributeName.split("_", 1)[0];
		if (KHR_mesh_quantization_ExtraAttrTypes[attrNamePrefix] && KHR_mesh_quantization_ExtraAttrTypes[attrNamePrefix].includes(attrType)) {
			this.extensionsUsed[KHR_MESH_QUANTIZATION] = true;
			this.extensionsRequired[KHR_MESH_QUANTIZATION] = true;
		}
	}
	/**
	* Process camera
	* @param {THREE.Camera} camera Camera to process
	* @return {number} Index of the processed mesh in the "camera" array
	*/
	processCamera(camera) {
		const json = this.json;
		if (!json.cameras) json.cameras = [];
		const isOrtho = camera.isOrthographicCamera;
		const cameraDef = { type: isOrtho ? "orthographic" : "perspective" };
		if (isOrtho) cameraDef.orthographic = {
			xmag: camera.right,
			ymag: camera.top,
			zfar: camera.far <= 0 ? .001 : camera.far,
			znear: camera.near < 0 ? 0 : camera.near
		};
		else cameraDef.perspective = {
			aspectRatio: camera.aspect,
			yfov: MathUtils.degToRad(camera.fov),
			zfar: camera.far <= 0 ? .001 : camera.far,
			znear: camera.near < 0 ? 0 : camera.near
		};
		if (camera.name !== "") cameraDef.name = camera.type;
		return json.cameras.push(cameraDef) - 1;
	}
	/**
	* Creates glTF animation entry from AnimationClip object.
	*
	* Status:
	* - Only properties listed in PATH_PROPERTIES may be animated.
	*
	* @param {THREE.AnimationClip} clip
	* @param {THREE.Object3D} root
	* @return {?number}
	*/
	processAnimation(clip, root) {
		const json = this.json;
		const nodeMap = this.nodeMap;
		if (!json.animations) json.animations = [];
		clip = GLTFExporter.Utils.mergeMorphTargetTracks(clip.clone(), root);
		const tracks = clip.tracks;
		const channels = [];
		const samplers = [];
		for (let i = 0; i < tracks.length; ++i) {
			const track = tracks[i];
			const trackBinding = PropertyBinding.parseTrackName(track.name);
			let trackNode = PropertyBinding.findNode(root, trackBinding.nodeName);
			const trackProperty = PATH_PROPERTIES[trackBinding.propertyName];
			if (trackBinding.objectName === "bones") {
				if (trackNode.isSkinnedMesh === true) trackNode = trackNode.skeleton.getBoneByName(trackBinding.objectIndex);
				else trackNode = void 0;
			}
			if (!trackNode || !trackProperty) {
				console.warn("THREE.GLTFExporter: Could not export animation track \"%s\".", track.name);
				continue;
			}
			const inputItemSize = 1;
			let outputItemSize = track.values.length / track.times.length;
			if (trackProperty === PATH_PROPERTIES.morphTargetInfluences) outputItemSize /= trackNode.morphTargetInfluences.length;
			let interpolation;
			if (track.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline === true) {
				interpolation = "CUBICSPLINE";
				outputItemSize /= 3;
			} else if (track.getInterpolation() === 2300) interpolation = "STEP";
			else interpolation = "LINEAR";
			samplers.push({
				input: this.processAccessor(new BufferAttribute(track.times, inputItemSize)),
				output: this.processAccessor(new BufferAttribute(track.values, outputItemSize)),
				interpolation
			});
			channels.push({
				sampler: samplers.length - 1,
				target: {
					node: nodeMap.get(trackNode),
					path: trackProperty
				}
			});
		}
		const animationDef = {
			name: clip.name || "clip_" + json.animations.length,
			samplers,
			channels
		};
		this.serializeUserData(clip, animationDef);
		json.animations.push(animationDef);
		return json.animations.length - 1;
	}
	/**
	* @param {THREE.Object3D} object
	* @return {?number}
	*/
	processSkin(object) {
		const json = this.json;
		const nodeMap = this.nodeMap;
		const node = json.nodes[nodeMap.get(object)];
		const skeleton = object.skeleton;
		if (skeleton === void 0) return null;
		const rootJoint = object.skeleton.bones[0];
		if (rootJoint === void 0) return null;
		const joints = [];
		const inverseBindMatrices = new Float32Array(skeleton.bones.length * 16);
		const temporaryBoneInverse = new Matrix4();
		for (let i = 0; i < skeleton.bones.length; ++i) {
			joints.push(nodeMap.get(skeleton.bones[i]));
			temporaryBoneInverse.copy(skeleton.boneInverses[i]);
			temporaryBoneInverse.multiply(object.bindMatrix).toArray(inverseBindMatrices, i * 16);
		}
		if (json.skins === void 0) json.skins = [];
		json.skins.push({
			inverseBindMatrices: this.processAccessor(new BufferAttribute(inverseBindMatrices, 16)),
			joints,
			skeleton: nodeMap.get(rootJoint)
		});
		return node.skin = json.skins.length - 1;
	}
	/**
	* Process Object3D node
	* @param {THREE.Object3D} object Object3D to processNodeAsync
	* @return {Promise<number>} Index of the node in the nodes list
	*/
	async processNodeAsync(object) {
		const json = this.json;
		const options = this.options;
		const nodeMap = this.nodeMap;
		if (!json.nodes) json.nodes = [];
		if (object.pivot !== null) return await this._processNodeWithPivotAsync(object);
		const nodeDef = {};
		if (options.trs) {
			const rotation = object.quaternion.toArray();
			const position = object.position.toArray();
			const scale = object.scale.toArray();
			if (!equalArray(rotation, [
				0,
				0,
				0,
				1
			])) nodeDef.rotation = rotation;
			if (!equalArray(position, [
				0,
				0,
				0
			])) nodeDef.translation = position;
			if (!equalArray(scale, [
				1,
				1,
				1
			])) nodeDef.scale = scale;
		} else {
			if (object.matrixAutoUpdate) object.updateMatrix();
			if (isIdentityMatrix(object.matrix) === false) nodeDef.matrix = object.matrix.elements;
		}
		if (object.name !== "") nodeDef.name = String(object.name);
		this.serializeUserData(object, nodeDef);
		if (object.isMesh || object.isLine || object.isPoints) {
			const meshIndex = await this.processMeshAsync(object);
			if (meshIndex !== null) nodeDef.mesh = meshIndex;
		} else if (object.isCamera) nodeDef.camera = this.processCamera(object);
		if (object.isSkinnedMesh) this.skins.push(object);
		const nodeIndex = json.nodes.push(nodeDef) - 1;
		nodeMap.set(object, nodeIndex);
		if (object.children.length > 0) {
			const children = [];
			for (let i = 0, l = object.children.length; i < l; i++) {
				const child = object.children[i];
				if (child.visible || options.onlyVisible === false) {
					const childNodeIndex = await this.processNodeAsync(child);
					if (childNodeIndex !== null) children.push(childNodeIndex);
				}
			}
			if (children.length > 0) nodeDef.children = children;
		}
		await this._invokeAllAsync(function(ext) {
			ext.writeNode && ext.writeNode(object, nodeDef);
		});
		return nodeIndex;
	}
	/**
	* Process Object3D node with pivot using container approach
	* @param {THREE.Object3D} object Object3D with pivot
	* @return {Promise<number>} Index of the container node
	*/
	async _processNodeWithPivotAsync(object) {
		const json = this.json;
		const options = this.options;
		const nodeMap = this.nodeMap;
		const pivot = object.pivot;
		const containerDef = {};
		const rotation = object.quaternion.toArray();
		const position = [
			object.position.x + pivot.x,
			object.position.y + pivot.y,
			object.position.z + pivot.z
		];
		const scale = object.scale.toArray();
		if (!equalArray(rotation, [
			0,
			0,
			0,
			1
		])) containerDef.rotation = rotation;
		if (!equalArray(position, [
			0,
			0,
			0
		])) containerDef.translation = position;
		if (!equalArray(scale, [
			1,
			1,
			1
		])) containerDef.scale = scale;
		containerDef.extras = { pivot: pivot.toArray() };
		if (object.name !== "") containerDef.name = String(object.name);
		this.serializeUserData(object, containerDef);
		const containerIndex = json.nodes.push(containerDef) - 1;
		nodeMap.set(object, containerIndex);
		const childDef = {};
		const childPosition = [
			-pivot.x,
			-pivot.y,
			-pivot.z
		];
		if (!equalArray(childPosition, [
			0,
			0,
			0
		])) childDef.translation = childPosition;
		if (object.isMesh || object.isLine || object.isPoints) {
			const meshIndex = await this.processMeshAsync(object);
			if (meshIndex !== null) childDef.mesh = meshIndex;
		} else if (object.isCamera) childDef.camera = this.processCamera(object);
		if (object.isSkinnedMesh) this.skins.push(object);
		const containerChildren = [json.nodes.push(childDef) - 1];
		if (object.children.length > 0) {
			const grandchildren = [];
			for (let i = 0, l = object.children.length; i < l; i++) {
				const child = object.children[i];
				if (child.visible || options.onlyVisible === false) {
					const childNodeIndex = await this.processNodeAsync(child);
					if (childNodeIndex !== null) grandchildren.push(childNodeIndex);
				}
			}
			if (grandchildren.length > 0) childDef.children = grandchildren;
		}
		containerDef.children = containerChildren;
		await this._invokeAllAsync(function(ext) {
			ext.writeNode && ext.writeNode(object, containerDef);
		});
		return containerIndex;
	}
	/**
	* Process Scene
	* @param {Scene} scene Scene to process
	*/
	async processSceneAsync(scene) {
		const json = this.json;
		const options = this.options;
		if (!json.scenes) {
			json.scenes = [];
			json.scene = 0;
		}
		const sceneDef = {};
		if (scene.name !== "") sceneDef.name = scene.name;
		json.scenes.push(sceneDef);
		const nodes = [];
		for (let i = 0, l = scene.children.length; i < l; i++) {
			const child = scene.children[i];
			if (child.visible || options.onlyVisible === false) {
				const nodeIndex = await this.processNodeAsync(child);
				if (nodeIndex !== null) nodes.push(nodeIndex);
			}
		}
		if (nodes.length > 0) sceneDef.nodes = nodes;
		this.serializeUserData(scene, sceneDef);
	}
	/**
	* Creates a Scene to hold a list of objects and parse it
	* @param {Array<THREE.Object3D>} objects List of objects to process
	*/
	async processObjectsAsync(objects) {
		const scene = new Scene();
		scene.name = "AuxScene";
		for (let i = 0; i < objects.length; i++) scene.children.push(objects[i]);
		await this.processSceneAsync(scene);
	}
	/**
	* @param {THREE.Object3D|Array<THREE.Object3D>} input
	*/
	async processInputAsync(input) {
		const options = this.options;
		input = input instanceof Array ? input : [input];
		await this._invokeAllAsync(function(ext) {
			ext.beforeParse && ext.beforeParse(input);
		});
		const objectsWithoutScene = [];
		for (let i = 0; i < input.length; i++) if (input[i] instanceof Scene) await this.processSceneAsync(input[i]);
		else objectsWithoutScene.push(input[i]);
		if (objectsWithoutScene.length > 0) await this.processObjectsAsync(objectsWithoutScene);
		for (let i = 0; i < this.skins.length; ++i) this.processSkin(this.skins[i]);
		if (input.length === 1) for (let i = 0; i < options.animations.length; ++i) this.processAnimation(options.animations[i], input[0]);
		else for (let i = 0; i < input.length; i++) {
			const animations = options.animations[i] || [];
			for (let j = 0; j < animations.length; ++j) this.processAnimation(animations[j], input[i]);
		}
		await this._invokeAllAsync(function(ext) {
			ext.afterParse && ext.afterParse(input);
		});
	}
	async _invokeAllAsync(func) {
		for (let i = 0, il = this.plugins.length; i < il; i++) await func(this.plugins[i]);
	}
};
/**
* Punctual Lights Extension
*
* Specification: https://github.com/KhronosGroup/glTF/tree/master/extensions/2.0/Khronos/KHR_lights_punctual
*
* @private
*/
var GLTFLightExtension = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "KHR_lights_punctual";
	}
	writeNode(light, nodeDef) {
		if (!light.isLight) return;
		if (!light.isDirectionalLight && !light.isPointLight && !light.isSpotLight) {
			console.warn("THREE.GLTFExporter: Only directional, point, and spot lights are supported.", light);
			return;
		}
		const writer = this.writer;
		const json = writer.json;
		const extensionsUsed = writer.extensionsUsed;
		const lightDef = {};
		if (light.name) lightDef.name = light.name;
		lightDef.color = light.color.toArray();
		lightDef.intensity = light.intensity;
		if (light.isDirectionalLight) lightDef.type = "directional";
		else if (light.isPointLight) {
			lightDef.type = "point";
			if (light.distance > 0) lightDef.range = light.distance;
		} else if (light.isSpotLight) {
			lightDef.type = "spot";
			if (light.distance > 0) lightDef.range = light.distance;
			lightDef.spot = {};
			lightDef.spot.innerConeAngle = (1 - light.penumbra) * light.angle;
			lightDef.spot.outerConeAngle = light.angle;
		}
		if (light.decay !== void 0 && light.decay !== 2) console.warn("THREE.GLTFExporter: Light decay may be lost. glTF is physically-based, and expects light.decay=2.");
		if (light.target && (light.target.parent !== light || light.target.position.x !== 0 || light.target.position.y !== 0 || light.target.position.z !== -1)) console.warn("THREE.GLTFExporter: Light direction may be lost. For best results, make light.target a child of the light with position 0,0,-1.");
		if (!extensionsUsed[this.name]) {
			json.extensions = json.extensions || {};
			json.extensions[this.name] = { lights: [] };
			extensionsUsed[this.name] = true;
		}
		const lights = json.extensions[this.name].lights;
		lights.push(lightDef);
		nodeDef.extensions = nodeDef.extensions || {};
		nodeDef.extensions[this.name] = { light: lights.length - 1 };
	}
};
/**
* Unlit Materials Extension
*
* Specification: https://github.com/KhronosGroup/glTF/tree/master/extensions/2.0/Khronos/KHR_materials_unlit
*
* @private
*/
var GLTFMaterialsUnlitExtension = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "KHR_materials_unlit";
	}
	async writeMaterialAsync(material, materialDef) {
		if (!material.isMeshBasicMaterial) return;
		const extensionsUsed = this.writer.extensionsUsed;
		materialDef.extensions = materialDef.extensions || {};
		materialDef.extensions[this.name] = {};
		extensionsUsed[this.name] = true;
		materialDef.pbrMetallicRoughness.metallicFactor = 0;
		materialDef.pbrMetallicRoughness.roughnessFactor = .9;
	}
};
/**
* Clearcoat Materials Extension
*
* Specification: https://github.com/KhronosGroup/glTF/tree/master/extensions/2.0/Khronos/KHR_materials_clearcoat
*
* @private
*/
var GLTFMaterialsClearcoatExtension = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "KHR_materials_clearcoat";
	}
	async writeMaterialAsync(material, materialDef) {
		if (!material.isMeshPhysicalMaterial || material.clearcoat === 0) return;
		const writer = this.writer;
		const extensionsUsed = writer.extensionsUsed;
		const extensionDef = {};
		extensionDef.clearcoatFactor = material.clearcoat;
		if (material.clearcoatMap) {
			const clearcoatMapDef = {
				index: await writer.processTextureAsync(material.clearcoatMap),
				texCoord: material.clearcoatMap.channel
			};
			writer.applyTextureTransform(clearcoatMapDef, material.clearcoatMap);
			extensionDef.clearcoatTexture = clearcoatMapDef;
		}
		extensionDef.clearcoatRoughnessFactor = material.clearcoatRoughness;
		if (material.clearcoatRoughnessMap) {
			const clearcoatRoughnessMapDef = {
				index: await writer.processTextureAsync(material.clearcoatRoughnessMap),
				texCoord: material.clearcoatRoughnessMap.channel
			};
			writer.applyTextureTransform(clearcoatRoughnessMapDef, material.clearcoatRoughnessMap);
			extensionDef.clearcoatRoughnessTexture = clearcoatRoughnessMapDef;
		}
		if (material.clearcoatNormalMap) {
			const clearcoatNormalMapDef = {
				index: await writer.processTextureAsync(material.clearcoatNormalMap),
				texCoord: material.clearcoatNormalMap.channel
			};
			if (material.clearcoatNormalScale.x !== 1) clearcoatNormalMapDef.scale = material.clearcoatNormalScale.x;
			writer.applyTextureTransform(clearcoatNormalMapDef, material.clearcoatNormalMap);
			extensionDef.clearcoatNormalTexture = clearcoatNormalMapDef;
		}
		materialDef.extensions = materialDef.extensions || {};
		materialDef.extensions[this.name] = extensionDef;
		extensionsUsed[this.name] = true;
	}
};
/**
* Materials dispersion Extension
*
* Specification: https://github.com/KhronosGroup/glTF/tree/master/extensions/2.0/Khronos/KHR_materials_dispersion
*
* @private
*/
var GLTFMaterialsDispersionExtension = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "KHR_materials_dispersion";
	}
	async writeMaterialAsync(material, materialDef) {
		if (!material.isMeshPhysicalMaterial || material.dispersion === 0) return;
		const extensionsUsed = this.writer.extensionsUsed;
		const extensionDef = {};
		extensionDef.dispersion = material.dispersion;
		materialDef.extensions = materialDef.extensions || {};
		materialDef.extensions[this.name] = extensionDef;
		extensionsUsed[this.name] = true;
	}
};
/**
* Iridescence Materials Extension
*
* Specification: https://github.com/KhronosGroup/glTF/tree/master/extensions/2.0/Khronos/KHR_materials_iridescence
*
* @private
*/
var GLTFMaterialsIridescenceExtension = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "KHR_materials_iridescence";
	}
	async writeMaterialAsync(material, materialDef) {
		if (!material.isMeshPhysicalMaterial || material.iridescence === 0) return;
		const writer = this.writer;
		const extensionsUsed = writer.extensionsUsed;
		const extensionDef = {};
		extensionDef.iridescenceFactor = material.iridescence;
		if (material.iridescenceMap) {
			const iridescenceMapDef = {
				index: await writer.processTextureAsync(material.iridescenceMap),
				texCoord: material.iridescenceMap.channel
			};
			writer.applyTextureTransform(iridescenceMapDef, material.iridescenceMap);
			extensionDef.iridescenceTexture = iridescenceMapDef;
		}
		extensionDef.iridescenceIor = material.iridescenceIOR;
		extensionDef.iridescenceThicknessMinimum = material.iridescenceThicknessMinimum;
		extensionDef.iridescenceThicknessMaximum = material.iridescenceThicknessMaximum;
		if (material.iridescenceThicknessMap) {
			const iridescenceThicknessMapDef = {
				index: await writer.processTextureAsync(material.iridescenceThicknessMap),
				texCoord: material.iridescenceThicknessMap.channel
			};
			writer.applyTextureTransform(iridescenceThicknessMapDef, material.iridescenceThicknessMap);
			extensionDef.iridescenceThicknessTexture = iridescenceThicknessMapDef;
		}
		materialDef.extensions = materialDef.extensions || {};
		materialDef.extensions[this.name] = extensionDef;
		extensionsUsed[this.name] = true;
	}
};
/**
* Transmission Materials Extension
*
* Specification: https://github.com/KhronosGroup/glTF/tree/master/extensions/2.0/Khronos/KHR_materials_transmission
*
* @private
*/
var GLTFMaterialsTransmissionExtension = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "KHR_materials_transmission";
	}
	async writeMaterialAsync(material, materialDef) {
		if (!material.isMeshPhysicalMaterial || material.transmission === 0) return;
		const writer = this.writer;
		const extensionsUsed = writer.extensionsUsed;
		const extensionDef = {};
		extensionDef.transmissionFactor = material.transmission;
		if (material.transmissionMap) {
			const transmissionMapDef = {
				index: await writer.processTextureAsync(material.transmissionMap),
				texCoord: material.transmissionMap.channel
			};
			writer.applyTextureTransform(transmissionMapDef, material.transmissionMap);
			extensionDef.transmissionTexture = transmissionMapDef;
		}
		materialDef.extensions = materialDef.extensions || {};
		materialDef.extensions[this.name] = extensionDef;
		extensionsUsed[this.name] = true;
	}
};
/**
* Materials Volume Extension
*
* Specification: https://github.com/KhronosGroup/glTF/tree/master/extensions/2.0/Khronos/KHR_materials_volume
*
* @private
*/
var GLTFMaterialsVolumeExtension = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "KHR_materials_volume";
	}
	async writeMaterialAsync(material, materialDef) {
		if (!material.isMeshPhysicalMaterial || material.transmission === 0) return;
		const writer = this.writer;
		const extensionsUsed = writer.extensionsUsed;
		const extensionDef = {};
		extensionDef.thicknessFactor = material.thickness;
		if (material.thicknessMap) {
			const thicknessMapDef = {
				index: await writer.processTextureAsync(material.thicknessMap),
				texCoord: material.thicknessMap.channel
			};
			writer.applyTextureTransform(thicknessMapDef, material.thicknessMap);
			extensionDef.thicknessTexture = thicknessMapDef;
		}
		if (material.attenuationDistance !== 1e400) extensionDef.attenuationDistance = material.attenuationDistance;
		extensionDef.attenuationColor = material.attenuationColor.toArray();
		materialDef.extensions = materialDef.extensions || {};
		materialDef.extensions[this.name] = extensionDef;
		extensionsUsed[this.name] = true;
	}
};
/**
* Materials ior Extension
*
* Specification: https://github.com/KhronosGroup/glTF/tree/master/extensions/2.0/Khronos/KHR_materials_ior
*
* @private
*/
var GLTFMaterialsIorExtension = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "KHR_materials_ior";
	}
	async writeMaterialAsync(material, materialDef) {
		if (!material.isMeshPhysicalMaterial || material.ior === 1.5) return;
		const extensionsUsed = this.writer.extensionsUsed;
		const extensionDef = {};
		extensionDef.ior = material.ior;
		materialDef.extensions = materialDef.extensions || {};
		materialDef.extensions[this.name] = extensionDef;
		extensionsUsed[this.name] = true;
	}
};
/**
* Materials specular Extension
*
* Specification: https://github.com/KhronosGroup/glTF/tree/master/extensions/2.0/Khronos/KHR_materials_specular
*
* @private
*/
var GLTFMaterialsSpecularExtension = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "KHR_materials_specular";
	}
	async writeMaterialAsync(material, materialDef) {
		if (!material.isMeshPhysicalMaterial || material.specularIntensity === 1 && material.specularColor.equals(DEFAULT_SPECULAR_COLOR) && !material.specularIntensityMap && !material.specularColorMap) return;
		const writer = this.writer;
		const extensionsUsed = writer.extensionsUsed;
		const extensionDef = {};
		if (material.specularIntensityMap) {
			const specularIntensityMapDef = {
				index: await writer.processTextureAsync(material.specularIntensityMap),
				texCoord: material.specularIntensityMap.channel
			};
			writer.applyTextureTransform(specularIntensityMapDef, material.specularIntensityMap);
			extensionDef.specularTexture = specularIntensityMapDef;
		}
		if (material.specularColorMap) {
			const specularColorMapDef = {
				index: await writer.processTextureAsync(material.specularColorMap),
				texCoord: material.specularColorMap.channel
			};
			writer.applyTextureTransform(specularColorMapDef, material.specularColorMap);
			extensionDef.specularColorTexture = specularColorMapDef;
		}
		extensionDef.specularFactor = material.specularIntensity;
		extensionDef.specularColorFactor = material.specularColor.toArray();
		materialDef.extensions = materialDef.extensions || {};
		materialDef.extensions[this.name] = extensionDef;
		extensionsUsed[this.name] = true;
	}
};
/**
* Sheen Materials Extension
*
* Specification: https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_materials_sheen
*
* @private
*/
var GLTFMaterialsSheenExtension = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "KHR_materials_sheen";
	}
	async writeMaterialAsync(material, materialDef) {
		if (!material.isMeshPhysicalMaterial || material.sheen == 0) return;
		const writer = this.writer;
		const extensionsUsed = writer.extensionsUsed;
		const extensionDef = {};
		if (material.sheenRoughnessMap) {
			const sheenRoughnessMapDef = {
				index: await writer.processTextureAsync(material.sheenRoughnessMap),
				texCoord: material.sheenRoughnessMap.channel
			};
			writer.applyTextureTransform(sheenRoughnessMapDef, material.sheenRoughnessMap);
			extensionDef.sheenRoughnessTexture = sheenRoughnessMapDef;
		}
		if (material.sheenColorMap) {
			const sheenColorMapDef = {
				index: await writer.processTextureAsync(material.sheenColorMap),
				texCoord: material.sheenColorMap.channel
			};
			writer.applyTextureTransform(sheenColorMapDef, material.sheenColorMap);
			extensionDef.sheenColorTexture = sheenColorMapDef;
		}
		extensionDef.sheenRoughnessFactor = material.sheenRoughness;
		extensionDef.sheenColorFactor = material.sheenColor.toArray();
		materialDef.extensions = materialDef.extensions || {};
		materialDef.extensions[this.name] = extensionDef;
		extensionsUsed[this.name] = true;
	}
};
/**
* Anisotropy Materials Extension
*
* Specification: https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_materials_anisotropy
*
* @private
*/
var GLTFMaterialsAnisotropyExtension = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "KHR_materials_anisotropy";
	}
	async writeMaterialAsync(material, materialDef) {
		if (!material.isMeshPhysicalMaterial || material.anisotropy == 0) return;
		const writer = this.writer;
		const extensionsUsed = writer.extensionsUsed;
		const extensionDef = {};
		if (material.anisotropyMap) {
			const anisotropyMapDef = { index: await writer.processTextureAsync(material.anisotropyMap) };
			writer.applyTextureTransform(anisotropyMapDef, material.anisotropyMap);
			extensionDef.anisotropyTexture = anisotropyMapDef;
		}
		extensionDef.anisotropyStrength = material.anisotropy;
		extensionDef.anisotropyRotation = material.anisotropyRotation;
		materialDef.extensions = materialDef.extensions || {};
		materialDef.extensions[this.name] = extensionDef;
		extensionsUsed[this.name] = true;
	}
};
/**
* Materials Emissive Strength Extension
*
* Specification: https://github.com/KhronosGroup/glTF/blob/5768b3ce0ef32bc39cdf1bef10b948586635ead3/extensions/2.0/Khronos/KHR_materials_emissive_strength/README.md
*
* @private
*/
var GLTFMaterialsEmissiveStrengthExtension = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "KHR_materials_emissive_strength";
	}
	async writeMaterialAsync(material, materialDef) {
		if (!material.isMeshStandardMaterial || material.emissiveIntensity === 1) return;
		const extensionsUsed = this.writer.extensionsUsed;
		const extensionDef = {};
		extensionDef.emissiveStrength = material.emissiveIntensity;
		materialDef.extensions = materialDef.extensions || {};
		materialDef.extensions[this.name] = extensionDef;
		extensionsUsed[this.name] = true;
	}
};
/**
* Materials bump Extension
*
* Specification: https://github.com/KhronosGroup/glTF/tree/master/extensions/2.0/Khronos/EXT_materials_bump
*
* @private
*/
var GLTFMaterialsBumpExtension = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "EXT_materials_bump";
	}
	async writeMaterialAsync(material, materialDef) {
		if (!material.isMeshStandardMaterial || material.bumpScale === 1 && !material.bumpMap) return;
		const writer = this.writer;
		const extensionsUsed = writer.extensionsUsed;
		const extensionDef = {};
		if (material.bumpMap) {
			const bumpMapDef = {
				index: await writer.processTextureAsync(material.bumpMap),
				texCoord: material.bumpMap.channel
			};
			writer.applyTextureTransform(bumpMapDef, material.bumpMap);
			extensionDef.bumpTexture = bumpMapDef;
		}
		extensionDef.bumpFactor = material.bumpScale;
		materialDef.extensions = materialDef.extensions || {};
		materialDef.extensions[this.name] = extensionDef;
		extensionsUsed[this.name] = true;
	}
};
/**
* GPU Instancing Extension
*
* Specification: https://github.com/KhronosGroup/glTF/tree/master/extensions/2.0/Vendor/EXT_mesh_gpu_instancing
*
* @private
*/
var GLTFMeshGpuInstancing = class {
	constructor(writer) {
		this.writer = writer;
		this.name = "EXT_mesh_gpu_instancing";
	}
	writeNode(object, nodeDef) {
		if (!object.isInstancedMesh) return;
		const writer = this.writer;
		const mesh = object;
		const translationAttr = new Float32Array(mesh.count * 3);
		const rotationAttr = new Float32Array(mesh.count * 4);
		const scaleAttr = new Float32Array(mesh.count * 3);
		const matrix = new Matrix4();
		const position = new Vector3();
		const quaternion = new Quaternion();
		const scale = new Vector3();
		for (let i = 0; i < mesh.count; i++) {
			mesh.getMatrixAt(i, matrix);
			matrix.decompose(position, quaternion, scale);
			position.toArray(translationAttr, i * 3);
			quaternion.toArray(rotationAttr, i * 4);
			scale.toArray(scaleAttr, i * 3);
		}
		const attributes = {
			TRANSLATION: writer.processAccessor(new BufferAttribute(translationAttr, 3)),
			ROTATION: writer.processAccessor(new BufferAttribute(rotationAttr, 4)),
			SCALE: writer.processAccessor(new BufferAttribute(scaleAttr, 3))
		};
		if (mesh.instanceColor) attributes._COLOR_0 = writer.processAccessor(mesh.instanceColor);
		nodeDef.extensions = nodeDef.extensions || {};
		nodeDef.extensions[this.name] = { attributes };
		writer.extensionsUsed[this.name] = true;
		writer.extensionsRequired[this.name] = true;
	}
};
/**
* Static utility functions
*
* @private
*/
GLTFExporter.Utils = {
	insertKeyframe: function(track, time) {
		const tolerance = .001;
		const valueSize = track.getValueSize();
		const times = new track.TimeBufferType(track.times.length + 1);
		const values = new track.ValueBufferType(track.values.length + valueSize);
		const interpolant = track.createInterpolant(new track.ValueBufferType(valueSize));
		let index;
		if (track.times.length === 0) {
			times[0] = time;
			for (let i = 0; i < valueSize; i++) values[i] = 0;
			index = 0;
		} else if (time < track.times[0]) {
			if (Math.abs(track.times[0] - time) < tolerance) return 0;
			times[0] = time;
			times.set(track.times, 1);
			values.set(interpolant.evaluate(time), 0);
			values.set(track.values, valueSize);
			index = 0;
		} else if (time > track.times[track.times.length - 1]) {
			if (Math.abs(track.times[track.times.length - 1] - time) < tolerance) return track.times.length - 1;
			times[times.length - 1] = time;
			times.set(track.times, 0);
			values.set(track.values, 0);
			values.set(interpolant.evaluate(time), track.values.length);
			index = times.length - 1;
		} else for (let i = 0; i < track.times.length; i++) {
			if (Math.abs(track.times[i] - time) < tolerance) return i;
			if (track.times[i] < time && track.times[i + 1] > time) {
				times.set(track.times.slice(0, i + 1), 0);
				times[i + 1] = time;
				times.set(track.times.slice(i + 1), i + 2);
				values.set(track.values.slice(0, (i + 1) * valueSize), 0);
				values.set(interpolant.evaluate(time), (i + 1) * valueSize);
				values.set(track.values.slice((i + 1) * valueSize), (i + 2) * valueSize);
				index = i + 1;
				break;
			}
		}
		track.times = times;
		track.values = values;
		return index;
	},
	mergeMorphTargetTracks: function(clip, root) {
		const tracks = [];
		const mergedTracks = {};
		const sourceTracks = clip.tracks;
		for (let i = 0; i < sourceTracks.length; ++i) {
			let sourceTrack = sourceTracks[i];
			const sourceTrackBinding = PropertyBinding.parseTrackName(sourceTrack.name);
			const sourceTrackNode = PropertyBinding.findNode(root, sourceTrackBinding.nodeName);
			if (sourceTrackBinding.propertyName !== "morphTargetInfluences" || sourceTrackBinding.propertyIndex === void 0) {
				tracks.push(sourceTrack);
				continue;
			}
			if (sourceTrack.createInterpolant !== sourceTrack.InterpolantFactoryMethodDiscrete && sourceTrack.createInterpolant !== sourceTrack.InterpolantFactoryMethodLinear) {
				if (sourceTrack.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline) throw new Error("THREE.GLTFExporter: Cannot merge tracks with glTF CUBICSPLINE interpolation.");
				console.warn("THREE.GLTFExporter: Morph target interpolation mode not yet supported. Using LINEAR instead.");
				sourceTrack = sourceTrack.clone();
				sourceTrack.setInterpolation(InterpolateLinear);
			}
			const targetCount = sourceTrackNode.morphTargetInfluences.length;
			const targetIndex = sourceTrackNode.morphTargetDictionary[sourceTrackBinding.propertyIndex];
			if (targetIndex === void 0) throw new Error("THREE.GLTFExporter: Morph target name not found: " + sourceTrackBinding.propertyIndex);
			let mergedTrack;
			if (mergedTracks[sourceTrackNode.uuid] === void 0) {
				mergedTrack = sourceTrack.clone();
				const values = new mergedTrack.ValueBufferType(targetCount * mergedTrack.times.length);
				for (let j = 0; j < mergedTrack.times.length; j++) values[j * targetCount + targetIndex] = mergedTrack.values[j];
				mergedTrack.name = (sourceTrackBinding.nodeName || "") + ".morphTargetInfluences";
				mergedTrack.values = values;
				mergedTracks[sourceTrackNode.uuid] = mergedTrack;
				tracks.push(mergedTrack);
				continue;
			}
			const sourceInterpolant = sourceTrack.createInterpolant(new sourceTrack.ValueBufferType(1));
			mergedTrack = mergedTracks[sourceTrackNode.uuid];
			for (let j = 0; j < mergedTrack.times.length; j++) mergedTrack.values[j * targetCount + targetIndex] = sourceInterpolant.evaluate(mergedTrack.times[j]);
			for (let j = 0; j < sourceTrack.times.length; j++) {
				const keyframeIndex = this.insertKeyframe(mergedTrack, sourceTrack.times[j]);
				mergedTrack.values[keyframeIndex * targetCount + targetIndex] = sourceTrack.values[j];
			}
		}
		clip.tracks = tracks;
		return clip;
	},
	toTypedBufferAttribute: function(srcAttribute, TypedArray) {
		const dstAttribute = new BufferAttribute(new TypedArray(srcAttribute.count * srcAttribute.itemSize), srcAttribute.itemSize, false);
		if (!srcAttribute.normalized && !srcAttribute.isInterleavedBufferAttribute) {
			dstAttribute.array.set(srcAttribute.array);
			return dstAttribute;
		}
		for (let i = 0, il = srcAttribute.count; i < il; i++) for (let j = 0; j < srcAttribute.itemSize; j++) dstAttribute.setComponent(i, j, srcAttribute.getComponent(i, j));
		return dstAttribute;
	}
};
// src/engine/studioExporter.ts
function triggerBlobDownload(blob, filename) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	a.rel = "noopener";
	a.style.display = "none";
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
	window.setTimeout(() => URL.revokeObjectURL(url), 4e3);
}
function safeFileSlug(name, fallback) {
	const asciiOrUnicode = name.trim().replace(/[\s/\\:*?"<>|]+/g, "_").replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "");
	if (!asciiOrUnicode) return fallback;
	return asciiOrUnicode;
}
function rasterizeTextureToCanvasTexture(source, createdTextures) {
	if (!source) return null;
	const img = source.image;
	if (!img) return null;
	if (typeof HTMLCanvasElement !== "undefined" && img instanceof HTMLCanvasElement) {
		if (img.width > 0 && img.height > 0) return source;
		return null;
	}
	if (source instanceof DataTexture && img && "data" in img && img.data && img.width && img.height) try {
		const canvas = document.createElement("canvas");
		canvas.width = img.width;
		canvas.height = img.height;
		const ctx = canvas.getContext("2d");
		if (!ctx) return null;
		const rgba = img.data.length === img.width * img.height * 4 ? new Uint8ClampedArray(img.data) : null;
		if (!rgba) return null;
		ctx.putImageData(new ImageData(rgba, img.width, img.height), 0, 0);
		const tex = new CanvasTexture(canvas);
		tex.flipY = source.flipY;
		tex.colorSpace = source.colorSpace;
		tex.wrapS = source.wrapS;
		tex.wrapT = source.wrapT;
		tex.needsUpdate = true;
		createdTextures.push(tex);
		return tex;
	} catch {
		return null;
	}
	const width = "naturalWidth" in img && typeof img.naturalWidth === "number" ? img.naturalWidth : "width" in img && typeof img.width === "number" ? img.width : 0;
	const height = "naturalHeight" in img && typeof img.naturalHeight === "number" ? img.naturalHeight : "height" in img && typeof img.height === "number" ? img.height : 0;
	if (width <= 0 || height <= 0) return null;
	if (typeof HTMLImageElement !== "undefined" && img instanceof HTMLImageElement && !img.complete) return null;
	try {
		const canvas = document.createElement("canvas");
		const scale = Math.min(1, 1024 / Math.max(width, height));
		canvas.width = Math.max(1, Math.round(width * scale));
		canvas.height = Math.max(1, Math.round(height * scale));
		const ctx = canvas.getContext("2d");
		if (!ctx) return null;
		ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
		const tex = new CanvasTexture(canvas);
		tex.flipY = source.flipY;
		tex.colorSpace = source.colorSpace;
		tex.wrapS = source.wrapS;
		tex.wrapT = source.wrapT;
		tex.magFilter = source.magFilter;
		tex.minFilter = source.minFilter;
		tex.needsUpdate = true;
		createdTextures.push(tex);
		return tex;
	} catch {
		return null;
	}
}
function convertMaterialForGlb(mat, createdMaterials, createdTextures) {
	const anyMat = mat;
	const mapRaw = anyMat.map ?? (anyMat.uniforms?.map?.value instanceof Texture ? anyMat.uniforms.map.value : null);
	const normalRaw = anyMat.normalMap ?? (anyMat.uniforms?.normalMap?.value instanceof Texture ? anyMat.uniforms.normalMap.value : null);
	const emissiveRaw = anyMat.emissiveMap ?? (anyMat.uniforms?.emissiveMap?.value instanceof Texture ? anyMat.uniforms.emissiveMap.value : null);
	const safeMap = rasterizeTextureToCanvasTexture(mapRaw, createdTextures);
	const safeNormal = rasterizeTextureToCanvasTexture(normalRaw, createdTextures);
	const safeEmissiveMap = rasterizeTextureToCanvasTexture(emissiveRaw, createdTextures);
	if (!(!anyMat.isMeshStandardMaterial && !anyMat.isMeshPhysicalMaterial) && !anyMat.isMToonMaterial && !anyMat.isShaderMaterial) {
		const cloned = mat.clone();
		cloned.map = safeMap;
		cloned.normalMap = safeNormal;
		cloned.emissiveMap = safeEmissiveMap;
		if (cloned.roughnessMap) cloned.roughnessMap = rasterizeTextureToCanvasTexture(cloned.roughnessMap, createdTextures);
		if (cloned.metalnessMap) cloned.metalnessMap = rasterizeTextureToCanvasTexture(cloned.metalnessMap, createdTextures);
		createdMaterials.push(cloned);
		return cloned;
	}
	const baseColor = anyMat.color ? anyMat.color.clone() : anyMat.uniforms?.litFactor?.value instanceof Color ? anyMat.uniforms.litFactor.value.clone() : new Color("#ffffff");
	const emissiveColor = anyMat.emissive ? anyMat.emissive.clone() : new Color("#000000");
	const alphaTest = typeof anyMat.alphaTest === "number" ? anyMat.alphaTest : 0;
	const opacity = typeof anyMat.opacity === "number" ? anyMat.opacity : 1;
	const isTransparent = Boolean(anyMat.transparent && opacity < .999);
	const std = new MeshStandardMaterial({
		name: mat.name || "karin_mat",
		color: baseColor,
		map: safeMap,
		normalMap: safeNormal,
		emissive: emissiveColor,
		emissiveMap: safeEmissiveMap,
		emissiveIntensity: typeof anyMat.emissiveIntensity === "number" ? anyMat.emissiveIntensity : 0,
		roughness: typeof anyMat.roughness === "number" ? anyMat.roughness : .72,
		metalness: typeof anyMat.metalness === "number" ? anyMat.metalness : .05,
		opacity,
		transparent: isTransparent,
		alphaTest,
		side: anyMat.side ?? 0,
		vertexColors: Boolean(anyMat.vertexColors)
	});
	createdMaterials.push(std);
	return std;
}
function validateGlbMagicHeader(buffer) {
	if (buffer.byteLength <= 100) return false;
	const view = new DataView(buffer);
	const magic = view.getUint32(0, true);
	const version = view.getUint32(4, true);
	const declaredLength = view.getUint32(8, true);
	return magic === 0x46546c67 && version === 2 && declaredLength <= buffer.byteLength;
}
function prepareSceneForGlbExport(root, createdMaterials, createdTextures) {
	root.updateMatrixWorld(true);
	let validMeshCount = 0;
	root.traverse((obj) => {
		if (!(obj instanceof Mesh)) return;
		if (!obj.visible) return;
		const geom = obj.geometry;
		const pos = geom?.getAttribute("position");
		if (!geom || !pos || pos.count === 0) {
			obj.visible = false;
			return;
		}
		if (Array.isArray(obj.material)) obj.material = obj.material.map((m) => m ? convertMaterialForGlb(m, createdMaterials, createdTextures) : m);
		else if (obj.material) obj.material = convertMaterialForGlb(obj.material, createdMaterials, createdTextures);
		validMeshCount += 1;
	});
	return validMeshCount;
}
/**
* Exports a built-in or customized KARINS 3D character (including its hairstyle,
* outfit, weapons, and accessories) as a validated binary .glb file with embedded textures.
*/
async function exportCharacterAsGlb(config, customFilename) {
	if (!config) throw new Error("بيانات الشخصية غير متوفرة للتصدير.");
	let asset = null;
	const createdMaterials = [];
	const createdTextures = [];
	try {
		asset = await loadCharacterModel(config);
		if (!asset || !asset.root) throw new Error("تعذر تحميل النموذج ثلاثي الأبعاد للشخصية.");
		if (prepareSceneForGlbExport(asset.root, createdMaterials, createdTextures) === 0) throw new Error("النموذج لا يحتوي على أي مجسمات جاهزة للتصدير.");
		const exporter = new GLTFExporter();
		const glbBuffer = await new Promise((resolve, reject) => {
			exporter.parse(asset.root, (result) => {
				if (result instanceof ArrayBuffer) resolve(result);
				else reject(/* @__PURE__ */ new Error("أرجع المصدّر صيغة غير ثنائية بدلاً من GLB."));
			}, (err) => {
				const message = err instanceof Error ? err.message : typeof err === "string" ? err : "خطأ غير معروف أثناء بناء ملف GLB.";
				reject(new Error(message));
			}, {
				binary: true,
				embedImages: true,
				onlyVisible: true,
				trs: true
			});
		});
		if (!validateGlbMagicHeader(glbBuffer)) throw new Error("ملف GLB الناتج غير مكتمل أو تالف.");
		const filename = `${customFilename ? safeFileSlug(customFilename.replace(/\.glb$/i, ""), "Karin_Character") : safeFileSlug(config.nameAr || config.id || "Karin_Character", "Karin_Character")}.glb`;
		triggerBlobDownload(new Blob([glbBuffer], { type: "model/gltf-binary" }), filename);
		return {
			filename,
			byteLength: glbBuffer.byteLength
		};
	} catch (err) {
		const reason = err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء تصدير الشخصية.";
		throw new Error(reason);
	} finally {
		for (const mat of createdMaterials) mat.dispose();
		for (const tex of createdTextures) tex.dispose();
		if (asset) {
			asset.clothSim?.dispose();
			disposeObject3D(asset.root);
		}
	}
}
/**
* Exports a character configuration preset (hair, face, colors, outfit, weapons, accessories)
* as an offline-shareable .karin.json file.
*/
function exportCharacterAsJson(config) {
	const payload = JSON.stringify({
		format: "karins-character-v1",
		exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
		character: {
			...config,
			customModelId: void 0,
			customModelName: void 0
		}
	}, null, 2);
	const filename = `${safeFileSlug(config.nameAr || config.id, "Karin_Character")}.karin.json`;
	triggerBlobDownload(new Blob([payload], { type: "application/json" }), filename);
	return { filename };
}
// src/components/CharacterStudioFrame.tsx
var import_jsx_runtime = require_jsx_runtime();
function CsEmeraldLine({ position = "bottom" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		"aria-hidden": "true",
		className: `pointer-events-none absolute left-0 h-px w-full ${position === "top" ? "top-0" : "bottom-0"}`,
		style: { background: "linear-gradient(90deg, rgba(0,149,100,0) 0%, rgba(8,234,160,1) 50%, rgba(0,149,100,0) 100%)" }
	});
}
function CsPanelTitle({ title, compact = false, className = "" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: `relative flex items-center bg-[#050b0e]/95 font-bold text-[#5eb086] ${compact ? "justify-center px-1 py-1.5 text-[10px] md:justify-start md:px-3 md:py-2 md:text-[11px] md:tracking-[0.08em]" : "justify-between px-3 py-2 text-[11px] tracking-[0.08em]"} ${className}`,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx(CsEmeraldLine, { position: "top" }),
			/* @__PURE__ */ import_jsx_runtime.jsx("span", {
				className: "truncate",
				children: title
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(CsEmeraldLine, { position: "bottom" })
		]
	});
}
function CsTokenBox({ active = false, rarity = "none", size = "md", asDiv = false, onClick, disabled = false, title, ariaLabel, children, badge, overlayCorner }) {
	const sharedClass = `group relative flex shrink-0 items-center justify-center overflow-hidden rounded-[4px] border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08eaa0] disabled:cursor-not-allowed disabled:opacity-55 ${size === "xs" ? "h-9 w-[50px]" : size === "sm" ? "h-11 w-11" : size === "lg" ? "h-[72px] w-[72px]" : "h-14 w-14"} ${active ? "border-[#08eaa0] bg-[#0a231c] shadow-[0_0_12px_rgba(8,234,160,0.28)]" : rarity === "gold" ? "border-[#ffb65d]/70 bg-[#1a160c] hover:border-[#ffb65d]" : rarity === "cyan" ? "border-[#3b9de3]/70 bg-[#0b1926] hover:border-[#3b9de3]" : rarity === "emerald" ? "border-[#08eaa0]/55 bg-[#081a15] hover:border-[#08eaa0]" : "border-[#2c3b42] bg-[#0b1418] hover:border-[#08eaa0]/70"}`;
	const inner = /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ import_jsx_runtime.jsx("span", {
			"aria-hidden": "true",
			className: `pointer-events-none absolute top-0 left-0 h-1.5 w-1.5 border-t border-l ${active ? "border-[#08eaa0]" : "border-white/25"}`
		}),
		/* @__PURE__ */ import_jsx_runtime.jsx("span", {
			"aria-hidden": "true",
			className: `pointer-events-none absolute bottom-0 right-0 h-1.5 w-1.5 border-b border-r ${active ? "border-[#08eaa0]" : "border-white/25"}`
		}),
		children,
		badge,
		overlayCorner
	] });
	if (asDiv) return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		title,
		className: sharedClass,
		children: inner
	});
	return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
		type: "button",
		onClick,
		disabled,
		title,
		"aria-label": ariaLabel ?? title,
		"aria-pressed": active,
		className: sharedClass,
		children: inner
	});
}
// src/components/WardrobeItemThumbnail.tsx
/**
* Compact crisp 2D garment/hair/shoe silhouette thumbnail tinted with the item's
* real palette so browsing the 158-item wardrobe shows recognizable designs.
*/
function WardrobeItemThumbnail({ category, itemId, primary, secondary, accent }) {
	const sec = secondary || primary;
	const acc = accent || "#08eaa0";
	const idLower = itemId.toLowerCase();
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-white/15 bg-[#050c0f]",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
			viewBox: "0 0 40 40",
			className: "h-8 w-8",
			fill: "none",
			"aria-hidden": "true",
			children: [
				category === "tops" && /* @__PURE__ */ import_jsx_runtime.jsx(import_jsx_runtime.Fragment, { children: idLower.includes("hoodie") ? /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M12 12Q20 5 28 12L35 19L30 23L27 19V34H13V19L10 23L5 19L12 12Z",
						fill: primary,
						stroke: "#ffffff",
						strokeOpacity: "0.28",
						strokeWidth: "1.2"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M16 11Q20 15 24 11",
						stroke: sec,
						strokeWidth: "2",
						strokeLinecap: "round"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M16 25H24L25 31H15L16 25Z",
						fill: sec,
						fillOpacity: "0.55"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("line", {
						x1: "18",
						y1: "13",
						x2: "18",
						y2: "20",
						stroke: acc,
						strokeWidth: "1.1"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("line", {
						x1: "22",
						y1: "13",
						x2: "22",
						y2: "20",
						stroke: acc,
						strokeWidth: "1.1"
					})
				] }) : idLower.includes("jacket") || idLower.includes("coat") ? /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M11 9L20 7L29 9L36 18L31 22L28 18V35H12V18L9 22L4 18L11 9Z",
						fill: primary,
						stroke: "#ffffff",
						strokeOpacity: "0.28",
						strokeWidth: "1.2"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
						x: "17",
						y: "9",
						width: "6",
						height: "26",
						fill: sec,
						fillOpacity: "0.7"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("line", {
						x1: "20",
						y1: "9",
						x2: "20",
						y2: "35",
						stroke: acc,
						strokeWidth: "1.2"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M13 18H16M24 18H27",
						stroke: acc,
						strokeWidth: "1.2"
					})
				] }) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M12 9Q20 13 28 9L35 16L30 21L27 18V34H13V18L10 21L5 16L12 9Z",
						fill: primary,
						stroke: "#ffffff",
						strokeOpacity: "0.28",
						strokeWidth: "1.2"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M15 20L20 26L25 20L20 17L15 20Z",
						fill: sec,
						fillOpacity: "0.75"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
						cx: "20",
						cy: "21",
						r: "1.5",
						fill: acc
					})
				] }) }),
				category === "bottoms" && /* @__PURE__ */ import_jsx_runtime.jsx(import_jsx_runtime.Fragment, { children: idLower.includes("skirt") || idLower.includes("dress") ? /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M13 9H27L32 33H8L13 9Z",
						fill: primary,
						stroke: "#ffffff",
						strokeOpacity: "0.28",
						strokeWidth: "1.2"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M16 10L13 33M20 10V33M24 10L27 33",
						stroke: sec,
						strokeWidth: "1.2",
						strokeOpacity: "0.7"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
						x: "12.5",
						y: "9",
						width: "15",
						height: "3.5",
						fill: acc,
						fillOpacity: "0.7"
					})
				] }) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M11 7H29L30 34H22L20 19L18 34H10L11 7Z",
						fill: primary,
						stroke: "#ffffff",
						strokeOpacity: "0.28",
						strokeWidth: "1.2"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
						x: "11",
						y: "7",
						width: "18",
						height: "3.5",
						fill: sec
					}),
					(idLower.includes("cargo") || idLower.includes("zip") || idLower.includes("tech")) && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
							x: "10.5",
							y: "16",
							width: "4.5",
							height: "6",
							rx: "1",
							fill: sec,
							stroke: acc,
							strokeWidth: "0.7"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
							x: "25",
							y: "16",
							width: "4.5",
							height: "6",
							rx: "1",
							fill: sec,
							stroke: acc,
							strokeWidth: "0.7"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("line", {
							x1: "15",
							y1: "25",
							x2: "11",
							y2: "25",
							stroke: acc,
							strokeWidth: "1"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("line", {
							x1: "25",
							y1: "25",
							x2: "29",
							y2: "25",
							stroke: acc,
							strokeWidth: "1"
						})
					] })
				] }) }),
				category === "shoes" && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M6 25V16L13 13L21 20L33 22Q36 23 35 28H6V25Z",
						fill: primary,
						stroke: "#ffffff",
						strokeOpacity: "0.3",
						strokeWidth: "1.2"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
						x: "6",
						y: "27",
						width: "29",
						height: "4",
						rx: "1.5",
						fill: sec
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M13 16L19 21",
						stroke: acc,
						strokeWidth: "1.5",
						strokeLinecap: "round"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("line", {
						x1: "17",
						y1: "18",
						x2: "19",
						y2: "16",
						stroke: "#fff",
						strokeWidth: "1.1"
					})
				] }),
				category === "hairstyles" && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M10 21C10 11 14 6 20 6C26 6 30 11 30 21L33 34C29 33 27 29 27 24C25 18 22 15 20 15C18 15 15 18 13 24C13 29 11 33 7 34L10 21Z",
						fill: primary,
						stroke: "#ffffff",
						strokeOpacity: "0.25",
						strokeWidth: "1"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M13 13Q20 9 27 13",
						stroke: sec === primary ? acc : sec,
						strokeWidth: "1.8",
						strokeLinecap: "round",
						strokeOpacity: "0.7"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("ellipse", {
						cx: "20",
						cy: "24",
						rx: "5.5",
						ry: "6.5",
						fill: "#e9c8ae"
					})
				] }),
				category === "hats" && /* @__PURE__ */ import_jsx_runtime.jsx(import_jsx_runtime.Fragment, { children: idLower.includes("crown") || idLower.includes("tiara") ? /* @__PURE__ */ import_jsx_runtime.jsx("path", {
					d: "M7 27L9 14L15 20L20 11L25 20L31 14L33 27H7Z",
					fill: primary,
					stroke: acc,
					strokeWidth: "1.2"
				}) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M9 24C9 15 14 11 20 11C26 11 31 15 31 24H9Z",
						fill: primary,
						stroke: "#ffffff",
						strokeOpacity: "0.28",
						strokeWidth: "1.2"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("ellipse", {
						cx: "20",
						cy: "25",
						rx: "14",
						ry: "3.2",
						fill: sec
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
						x: "9.5",
						y: "21",
						width: "21",
						height: "2.4",
						fill: acc
					})
				] }) }),
				category === "accessories" && /* @__PURE__ */ import_jsx_runtime.jsx(import_jsx_runtime.Fragment, { children: idLower.includes("scarf") ? /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("ellipse", {
						cx: "20",
						cy: "14",
						rx: "11",
						ry: "4.5",
						fill: primary,
						stroke: "#fff",
						strokeOpacity: "0.25",
						strokeWidth: "1"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M22 17L27 34H21L18 18Z",
						fill: primary,
						stroke: sec,
						strokeWidth: "0.9"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: "M13 17L10 30H15L17 18Z",
						fill: sec
					})
				] }) : idLower.includes("glass") || idLower.includes("visor") ? /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
						x: "6",
						y: "16",
						width: "12",
						height: "8",
						rx: "3",
						fill: sec,
						fillOpacity: "0.35",
						stroke: primary,
						strokeWidth: "1.8"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
						x: "22",
						y: "16",
						width: "12",
						height: "8",
						rx: "3",
						fill: sec,
						fillOpacity: "0.35",
						stroke: primary,
						strokeWidth: "1.8"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("line", {
						x1: "18",
						y1: "20",
						x2: "22",
						y2: "20",
						stroke: acc,
						strokeWidth: "1.8"
					})
				] }) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx("polygon", {
					points: "20,7 31,20 20,33 9,20",
					fill: primary,
					stroke: acc,
					strokeWidth: "1.4"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("polygon", {
					points: "20,13 25,20 20,27 15,20",
					fill: sec,
					fillOpacity: "0.85"
				})] }) })
			]
		})
	});
}
// src/components/CharacterStudioEditor.tsx
/**
* Authentic M3-org/CharacterStudio UI powered by the Karin World Wardrobe
* Features loose/folded procedural garments, real-time Verlet cloth physics with
* wind gust/swirl control, modern chunky shoes, hairstyles, hats, and accessories.
*/
var SKIN_SWATCHES = [
	"#f6dccb",
	"#ecc3a8",
	"#d9a480",
	"#b9825c",
	"#8c5b3e",
	"#5e3c28"
];
var EYE_SWATCHES = [
	"#08eaa0",
	"#38bdf8",
	"#a855f7",
	"#f59e0b",
	"#ec4899",
	"#ef4444",
	"#1f2937"
];
var GENDER_FACE_OPTIONS = [
	{
		id: "feminine",
		label: "أنثوي"
	},
	{
		id: "neutral",
		label: "محايد"
	},
	{
		id: "masculine",
		label: "ذكوري"
	}
];
var FACE_SHAPE_OPTIONS = [
	{
		id: "oval",
		label: "بيضاوي"
	},
	{
		id: "soft",
		label: "ناعم"
	},
	{
		id: "sharp",
		label: "حاد"
	},
	{
		id: "square",
		label: "مربع"
	}
];
var EYE_STYLE_OPTIONS = [
	{
		id: "determined",
		label: "حازمة"
	},
	{
		id: "gentle",
		label: "لطيفة"
	},
	{
		id: "mystic",
		label: "غامضة"
	},
	{
		id: "sharp",
		label: "حادة"
	},
	{
		id: "sharp_male",
		label: "رجالية"
	}
];
var EYEBROW_OPTIONS = [
	{
		id: "arched",
		label: "مقوّسة"
	},
	{
		id: "straight",
		label: "مستقيمة"
	},
	{
		id: "bold",
		label: "كثيفة"
	},
	{
		id: "gentle",
		label: "لطيفة"
	}
];
var NOSE_OPTIONS = [
	{
		id: "delicate",
		label: "ناعم"
	},
	{
		id: "defined",
		label: "محدد"
	},
	{
		id: "anime",
		label: "أنمي"
	},
	{
		id: "prominent",
		label: "بارز"
	}
];
var MOUTH_OPTIONS = [
	{
		id: "smile",
		label: "ابتسامة"
	},
	{
		id: "confident",
		label: "واثق"
	},
	{
		id: "calm",
		label: "هادئ"
	},
	{
		id: "serious",
		label: "جاد"
	},
	{
		id: "smirk",
		label: "جانبية"
	}
];
var FACIAL_HAIR_OPTIONS = [
	{
		id: "none",
		label: "بدون"
	},
	{
		id: "stubble",
		label: "خفيفة"
	},
	{
		id: "mustache",
		label: "شارب"
	},
	{
		id: "short_beard",
		label: "قصيرة"
	},
	{
		id: "full_beard",
		label: "كاملة"
	}
];
var ANIM_OPTIONS = [
	{
		id: "idle",
		label: "وقوف"
	},
	{
		id: "walk",
		label: "مشي"
	},
	{
		id: "run",
		label: "جري"
	},
	{
		id: "jump",
		label: "قفز"
	},
	{
		id: "wave",
		label: "تلويح"
	},
	{
		id: "sit",
		label: "جلوس"
	}
];
var CATEGORY_ICONS = {
	tops: Shirt,
	bottoms: SlidersHorizontal,
	shoes: Footprints,
	hairstyles: Scissors,
	hats: Crown,
	accessories: Gem
};
function mapInitialTabToCategory(tab) {
	if (tab === "hair") return "hairstyles";
	if (tab === "accessories") return "accessories";
	if (tab === "gear") return "shoes";
	return "tops";
}
function CharacterStudioEditor({ initialCharacter, initialTab, onSaveAndActivate, onEnterWorldWithCharacter, onDeleteCharacter, onBack }) {
	const [character, setCharacter] = import_react.useState(() => ({
		...initialCharacter,
		wardrobe: initialCharacter.wardrobe ? {
			...initialCharacter.wardrobe,
			accessories: [...initialCharacter.wardrobe.accessories]
		} : {
			...DEFAULT_KARIN_WARDROBE,
			accessories: [...DEFAULT_KARIN_WARDROBE.accessories]
		}
	}));
	const wardrobe = character.wardrobe ?? DEFAULT_KARIN_WARDROBE;
	const [activeCategory, setActiveCategory] = import_react.useState(() => mapInitialTabToCategory(initialTab));
	const [wardrobePopupOpen, setWardrobePopupOpen] = import_react.useState(() => initialTab === "hair" || initialTab === "clothing" || initialTab === "accessories" || initialTab === "gear");
	const [activeTool, setActiveTool] = import_react.useState(() => initialTab === "identity" ? "info" : initialTab === "body" || initialTab === "face" ? "body" : null);
	const [searchQuery, setSearchQuery] = import_react.useState("");
	const [focusedAccId, setFocusedAccId] = import_react.useState("multi_joint_scarf");
	const [animState, setAnimState] = import_react.useState("idle");
	const [isPlaying, setIsPlaying] = import_react.useState(true);
	const [autoRotate, setAutoRotate] = import_react.useState(false);
	const [wireframe, setWireframe] = import_react.useState(false);
	const [windStrength, setWindStrength] = import_react.useState(.55);
	const [statusNote, setStatusNote] = import_react.useState(null);
	const [isModelLoading, setIsModelLoading] = import_react.useState(true);
	const [isLandscapeMobile, setIsLandscapeMobile] = import_react.useState(() => typeof window !== "undefined" ? window.matchMedia("(orientation: landscape) and (max-height: 540px)").matches : false);
	const [isDesktopMd, setIsDesktopMd] = import_react.useState(() => typeof window !== "undefined" ? window.matchMedia("(min-width: 768px)").matches : true);
	const [autoSavedFlash, setAutoSavedFlash] = import_react.useState(false);
	const [isExportingGlb, setIsExportingGlb] = import_react.useState(false);
	const viewportRef = import_react.useRef(null);
	const sceneRef = import_react.useRef(null);
	const stageGroupRef = import_react.useRef(null);
	const studioChairRef = import_react.useRef(null);
	const controlsRef = import_react.useRef(null);
	const cameraRef = import_react.useRef(null);
	const assetRef = import_react.useRef(null);
	const loadedGenderRef = import_react.useRef(null);
	const loadedStructuralKeyRef = import_react.useRef(null);
	const latestWardrobeRef = import_react.useRef(wardrobe);
	const latestCharacterForBuildRef = import_react.useRef(character);
	const animatorRef = import_react.useRef(null);
	const animStateRef = import_react.useRef(animState);
	const isPlayingRef = import_react.useRef(isPlaying);
	const autoRotateRef = import_react.useRef(autoRotate);
	const windRef = import_react.useRef(windStrength);
	const wireframeRef = import_react.useRef(wireframe);
	const latestCharacterRef = import_react.useRef(character);
	const hasEditedRef = import_react.useRef(false);
	const isDeletedRef = import_react.useRef(false);
	const isLandscapeMobileRef = import_react.useRef(isLandscapeMobile);
	const leftPopupOpenRef = import_react.useRef(false);
	const portraitSheetOpenRef = import_react.useRef(false);
	const toastTimerRef = import_react.useRef(null);
	const autoSaveFlashTimerRef = import_react.useRef(null);
	latestWardrobeRef.current = wardrobe;
	latestCharacterForBuildRef.current = character;
	animStateRef.current = animState;
	isPlayingRef.current = isPlaying;
	autoRotateRef.current = autoRotate;
	windRef.current = windStrength;
	wireframeRef.current = wireframe;
	latestCharacterRef.current = character;
	isLandscapeMobileRef.current = isLandscapeMobile;
	leftPopupOpenRef.current = isLandscapeMobile && (wardrobePopupOpen || Boolean(activeTool));
	portraitSheetOpenRef.current = !isLandscapeMobile && !isDesktopMd && (wardrobePopupOpen || Boolean(activeTool));
	const showToast = import_react.useCallback((msg) => {
		setStatusNote(msg);
		if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
		toastTimerRef.current = window.setTimeout(() => {
			setStatusNote((cur) => cur === msg ? null : cur);
			toastTimerRef.current = null;
		}, 2600);
	}, []);
	import_react.useEffect(() => {
		const onKeyDown = (e) => {
			if (e.key === "Escape") {
				setWardrobePopupOpen(false);
				setActiveTool(null);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);
	import_react.useEffect(() => {
		const mqLand = window.matchMedia("(orientation: landscape) and (max-height: 540px)");
		const mqMd = window.matchMedia("(min-width: 768px)");
		const onChange = () => {
			setIsLandscapeMobile(mqLand.matches);
			setIsDesktopMd(mqMd.matches);
		};
		onChange();
		mqLand.addEventListener("change", onChange);
		mqMd.addEventListener("change", onChange);
		return () => {
			mqLand.removeEventListener("change", onChange);
			mqMd.removeEventListener("change", onChange);
		};
	}, []);
	import_react.useEffect(() => {
		if (!hasEditedRef.current) {
			hasEditedRef.current = true;
			return;
		}
		if (isDeletedRef.current) return;
		const timer = window.setTimeout(() => {
			if (isDeletedRef.current) return;
			saveCharacterConfig(latestCharacterRef.current);
			setAutoSavedFlash(true);
			if (autoSaveFlashTimerRef.current !== null) window.clearTimeout(autoSaveFlashTimerRef.current);
			autoSaveFlashTimerRef.current = window.setTimeout(() => {
				setAutoSavedFlash(false);
				autoSaveFlashTimerRef.current = null;
			}, 1200);
		}, 250);
		return () => window.clearTimeout(timer);
	}, [character]);
	import_react.useEffect(() => {
		return () => {
			if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
			if (autoSaveFlashTimerRef.current !== null) window.clearTimeout(autoSaveFlashTimerRef.current);
			if (!isDeletedRef.current) saveCharacterConfig(latestCharacterRef.current);
		};
	}, []);
	const applyCameraFramingOffset = import_react.useCallback((cam, cw, ch) => {
		if (isLandscapeMobileRef.current && leftPopupOpenRef.current && cw > 480) {
			const popupW = Math.min(264, cw * .34) + 8;
			const centerShiftPx = Math.round((popupW - 62) * .5);
			cam.setViewOffset(cw, ch, -centerShiftPx, 0, cw, ch);
		} else if (portraitSheetOpenRef.current && ch > 420) {
			const shiftY = Math.round(Math.min(340, ch * .46) * .42);
			cam.setViewOffset(cw, ch, 0, shiftY, cw, ch);
		} else cam.clearViewOffset();
		cam.updateProjectionMatrix();
	}, []);
	const getResponsiveDistance = import_react.useCallback((baseDistance) => {
		const container = viewportRef.current;
		const cw = container?.clientWidth || window.innerWidth || 1024;
		const ch = container?.clientHeight || window.innerHeight || 720;
		if (cw / Math.max(ch, 1) < .78) return {
			dist: baseDistance * 1.48,
			targetYOffset: -.02
		};
		if (isLandscapeMobileRef.current) return {
			dist: baseDistance * 1.02,
			targetYOffset: -.02
		};
		return {
			dist: baseDistance * 1.06,
			targetYOffset: 0
		};
	}, []);
	const updateWardrobe = import_react.useCallback((updater) => {
		setCharacter((prev) => {
			const nextW = updater(prev.wardrobe ?? DEFAULT_KARIN_WARDROBE);
			return {
				...prev,
				wardrobe: nextW,
				updatedAt: Date.now()
			};
		});
	}, []);
	const focusCameraForCategory = import_react.useCallback((cat) => {
		const meta = WARDROBE_CATEGORY_META.find((m) => m.id === cat);
		const cam = cameraRef.current;
		const ctrl = controlsRef.current;
		if (!meta || !cam || !ctrl) return;
		const { dist, targetYOffset } = getResponsiveDistance(meta.cameraDistance);
		const targetY = meta.cameraTargetY + targetYOffset;
		ctrl.target.set(0, targetY, 0);
		cam.position.set(0, targetY + .14, dist);
		ctrl.update();
	}, [getResponsiveDistance]);
	import_react.useEffect(() => {
		const container = viewportRef.current;
		if (!container) return;
		let disposed = false;
		let rafId = 0;
		let timerId = 0;
		const scene = new Scene();
		scene.background = new Color("#050b0e");
		sceneRef.current = scene;
		const w = Math.max(container.clientWidth, 320);
		const h = Math.max(container.clientHeight, 320);
		const aspect = w / h;
		const initDist = aspect < .78 ? 4.55 : h < 540 ? 3.55 : 3.75;
		const initTargetY = aspect < .78 ? .86 : .9;
		const camera = new PerspectiveCamera(32, aspect, .1, 60);
		camera.position.set(0, initTargetY + .16, initDist);
		cameraRef.current = camera;
		const studio = createStudioRenderer(container, scene, { maxPixelRatio: 2 });
		const { renderer, isSoftwareGl } = studio;
		renderer.toneMappingExposure = .96;
		const controls = new OrbitControls(camera, renderer.domElement);
		controls.enableDamping = true;
		controls.dampingFactor = .08;
		controls.target.set(0, initTargetY, 0);
		controls.minDistance = .85;
		controls.maxDistance = 6.5;
		controls.maxPolarAngle = Math.PI * .51;
		controls.update();
		controlsRef.current = controls;
		preloadKarinVrmAvatars();
		scene.add(new HemisphereLight("#faf6f0", "#181412", .88));
		const key = new DirectionalLight("#fff8ee", 1.5);
		key.position.set(2.5, 4, 3.2);
		key.castShadow = !isSoftwareGl;
		key.shadow.mapSize.set(1024, 1024);
		key.shadow.bias = -5e-4;
		scene.add(key);
		const rim = new DirectionalLight("#08eaa0", .56);
		rim.position.set(-2.4, 2.5, -3.8);
		scene.add(rim);
		const fill = new DirectionalLight("#ffede2", .54);
		fill.position.set(-2.4, 1.4, 2.4);
		scene.add(fill);
		const floorGeo = new CircleGeometry(1.5, 64);
		const floorMat = new MeshStandardMaterial({
			color: "#0b161b",
			roughness: .72,
			metalness: .22
		});
		const floor = new Mesh(floorGeo, floorMat);
		floor.rotation.x = -Math.PI / 2;
		floor.receiveShadow = true;
		scene.add(floor);
		const grid = new GridHelper(6, 18, "#0f3f33", "#091a1d");
		grid.position.y = .001;
		scene.add(grid);
		const ringOuter = new Mesh(new RingGeometry(.76, .79, 64), new MeshBasicMaterial({
			color: "#08eaa0",
			transparent: true,
			opacity: .75,
			side: 2
		}));
		ringOuter.rotation.x = -Math.PI / 2;
		ringOuter.position.y = .004;
		scene.add(ringOuter);
		const ringInner = new Mesh(new RingGeometry(.54, .556, 64), new MeshBasicMaterial({
			color: "#34d399",
			transparent: true,
			opacity: .3,
			side: 2
		}));
		ringInner.rotation.x = -Math.PI / 2;
		ringInner.position.y = .003;
		scene.add(ringInner);
		const stageGroup = new Group();
		scene.add(stageGroup);
		stageGroupRef.current = stageGroup;
		const studioChair = new Group();
		const chairWoodMat = new MeshStandardMaterial({
			color: "#1b2830",
			roughness: .45,
			metalness: .35
		});
		const chairCushionMat = new MeshStandardMaterial({
			color: "#0e332b",
			roughness: .72,
			metalness: .08
		});
		const chairTrimMat = new MeshStandardMaterial({
			color: "#08eaa0",
			emissive: "#04553b",
			emissiveIntensity: .45,
			roughness: .35,
			metalness: .75
		});
		const seatBase = new Mesh(new BoxGeometry(.5, .055, .48), chairWoodMat);
		seatBase.position.set(0, .42, -.08);
		seatBase.castShadow = !isSoftwareGl;
		seatBase.receiveShadow = true;
		studioChair.add(seatBase);
		const seatPad = new Mesh(new BoxGeometry(.46, .045, .44), chairCushionMat);
		seatPad.position.set(0, .46, -.08);
		seatPad.castShadow = !isSoftwareGl;
		studioChair.add(seatPad);
		const backrest = new Mesh(new BoxGeometry(.48, .48, .05), chairWoodMat);
		backrest.position.set(0, .74, -.31);
		backrest.rotation.x = -.08;
		backrest.castShadow = !isSoftwareGl;
		studioChair.add(backrest);
		const backPad = new Mesh(new BoxGeometry(.42, .36, .03), chairCushionMat);
		backPad.position.set(0, .75, -.275);
		backPad.rotation.x = -.08;
		studioChair.add(backPad);
		const trimStrip = new Mesh(new BoxGeometry(.5, .016, .016), chairTrimMat);
		trimStrip.position.set(0, .42, .165);
		studioChair.add(trimStrip);
		for (const [lx, lz] of [
			[-.21, -.28],
			[.21, -.28],
			[-.21, .12],
			[.21, .12]
		]) {
			const leg = new Mesh(new CylinderGeometry(.022, .018, .41, 12), chairWoodMat);
			leg.position.set(lx, .205, lz);
			leg.castShadow = !isSoftwareGl;
			studioChair.add(leg);
		}
		studioChair.visible = animStateRef.current === "sit";
		scene.add(studioChair);
		studioChairRef.current = studioChair;
		const resizeObserver = new ResizeObserver(() => {
			if (disposed || !container) return;
			const cw = Math.max(container.clientWidth, 160);
			const ch = Math.max(container.clientHeight, 160);
			camera.aspect = cw / ch;
			applyCameraFramingOffset(camera, cw, ch);
			renderer.setSize(cw, ch, false);
		});
		resizeObserver.observe(container);
		let lastTime = performance.now();
		const stepFrame = () => {
			if (disposed) return;
			const now = performance.now();
			const dt = Math.min((now - lastTime) * .001, .05);
			lastTime = now;
			controls.autoRotate = autoRotateRef.current;
			controls.autoRotateSpeed = 2;
			controls.update();
			const asset = assetRef.current;
			const animator = animatorRef.current;
			if (asset?.clothSim) asset.clothSim.windStrength = windRef.current;
			if (studioChairRef.current) studioChairRef.current.visible = animStateRef.current === "sit";
			if (animator && isPlayingRef.current) {
				animator.setState(animStateRef.current);
				animator.update(dt);
			}
			renderer.render(scene, camera);
			if (isSoftwareGl) scheduleAfterDraw(renderer, stepFrame, (id) => {
				timerId = id;
			});
			else rafId = requestAnimationFrame(stepFrame);
		};
		stepFrame();
		return () => {
			disposed = true;
			cancelAnimationFrame(rafId);
			window.clearTimeout(timerId);
			resizeObserver.disconnect();
			assetRef.current?.clothSim?.dispose();
			if (assetRef.current?.clothWorldGroup) scene.remove(assetRef.current.clothWorldGroup);
			disposeObject3D(stageGroup);
			if (studioChairRef.current) {
				disposeObject3D(studioChairRef.current);
				studioChairRef.current = null;
			}
			floorGeo.dispose();
			floorMat.dispose();
			controls.dispose();
			studio.dispose();
			sceneRef.current = null;
		};
	}, []);
	const hairItemForKey = findWardrobeItem("hairstyles", wardrobe.hairId);
	const hairColorPattern = hairItemForKey ? resolveWardrobeColor(hairItemForKey, wardrobe.hairColorId).pattern ?? "solid" : "solid";
	const structuralKey = JSON.stringify({
		genderStyle: character.genderStyle,
		bodyBuild: character.bodyBuild,
		heightScale: character.heightScale,
		shoulderWidth: character.shoulderWidth,
		waistWidth: character.waistWidth,
		hipWidth: character.hipWidth,
		shoulderSlope: character.shoulderSlope,
		skinColor: character.skinColor,
		eyeColor: character.eyeColor,
		eyeStyle: character.eyeStyle,
		eyebrowStyle: character.eyebrowStyle,
		noseStyle: character.noseStyle,
		mouthStyle: character.mouthStyle,
		faceShape: character.faceShape,
		facialHair: character.facialHair,
		customModelId: character.customModelId,
		topId: wardrobe.topId,
		bottomId: wardrobe.bottomId,
		shoeId: wardrobe.shoeId,
		hatId: wardrobe.hatId,
		hairId: wardrobe.hairId,
		hairColorPattern,
		accessories: wardrobe.accessories,
		fitScales: wardrobe.fitScales
	});
	import_react.useEffect(() => {
		const asset = assetRef.current;
		if (!asset || loadedStructuralKeyRef.current !== structuralKey) return;
		applyInstantWardrobeColors(asset.root, asset.clothWorldGroup, wardrobe);
	}, [
		structuralKey,
		wardrobe.topColorId,
		wardrobe.bottomColorId,
		wardrobe.shoeColorId,
		wardrobe.hatColorId,
		wardrobe.hairColorId
	]);
	import_react.useEffect(() => {
		const stage = stageGroupRef.current;
		if (!stage) return;
		let cancelled = false;
		const clearCurrentAsset = () => {
			if (assetRef.current) {
				assetRef.current.clothSim?.dispose();
				if (assetRef.current.clothWorldGroup) sceneRef.current?.remove(assetRef.current.clothWorldGroup);
				disposeObject3D(stage);
				assetRef.current = null;
				animatorRef.current = null;
			}
		};
		const nextCharacter = latestCharacterForBuildRef.current;
		latestWardrobeRef.current;
		const nextGender = nextCharacter.genderStyle ?? null;
		const showSpinner = !assetRef.current || loadedGenderRef.current !== nextGender;
		if (showSpinner) setIsModelLoading(true);
		const delayMs = showSpinner ? 0 : 95;
		const buildTimer = window.setTimeout(() => {
			if (cancelled) return;
			const charNow = latestCharacterForBuildRef.current;
			const wardNow = latestWardrobeRef.current;
			buildStylizedAnimeCharacterWithVrm(charNow, wardNow).then((asset) => {
				if (cancelled) {
					asset.clothSim?.dispose();
					disposeObject3D(asset.root);
					return;
				}
				clearCurrentAsset();
				if (wireframeRef.current) {
					asset.root.traverse((obj) => {
						if (obj instanceof Mesh) (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((m) => {
							if ("wireframe" in m) m.wireframe = true;
						});
					});
					asset.clothWorldGroup?.traverse((obj) => {
						if (obj instanceof Mesh) (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((m) => {
							if ("wireframe" in m) m.wireframe = true;
						});
					});
				}
				applyInstantWardrobeColors(asset.root, asset.clothWorldGroup, latestWardrobeRef.current);
				stage.add(asset.root);
				if (asset.clothWorldGroup) sceneRef.current?.add(asset.clothWorldGroup);
				if (asset.clothSim) asset.clothSim.windStrength = windRef.current;
				const animator = new CharacterAnimator(asset);
				animator.setState(animStateRef.current);
				for (let i = 0; i < 6; i++) animator.update(.016);
				assetRef.current = asset;
				loadedGenderRef.current = charNow.genderStyle ?? null;
				loadedStructuralKeyRef.current = structuralKey;
				animatorRef.current = animator;
				requestAnimationFrame(() => {
					requestAnimationFrame(() => {
						if (!cancelled) setIsModelLoading(false);
					});
				});
			}).catch(() => {
				if (!cancelled) setIsModelLoading(false);
			});
		}, delayMs);
		return () => {
			cancelled = true;
			window.clearTimeout(buildTimer);
		};
	}, [structuralKey]);
	import_react.useEffect(() => {
		const cam = cameraRef.current;
		const container = viewportRef.current;
		if (!cam || !container) return;
		const cw = Math.max(container.clientWidth, 160);
		const ch = Math.max(container.clientHeight, 160);
		applyCameraFramingOffset(cam, cw, ch);
	}, [
		isLandscapeMobile,
		isDesktopMd,
		wardrobePopupOpen,
		activeTool,
		applyCameraFramingOffset
	]);
	import_react.useEffect(() => {
		const asset = assetRef.current;
		if (!asset) return;
		const apply = (group) => {
			group?.traverse((obj) => {
				if (obj instanceof Mesh) (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((m) => {
					if ("wireframe" in m) m.wireframe = wireframe;
				});
			});
		};
		apply(asset.root);
		apply(asset.clothWorldGroup);
	}, [wireframe]);
	const activeCategoryItems = import_react.useMemo(() => {
		const list = ALL_WARDROBE_ITEMS[activeCategory];
		const q = searchQuery.trim();
		if (!q) return list;
		return list.filter((i) => i.nameAr.includes(q) || i.descriptionAr.includes(q) || i.id.includes(q));
	}, [activeCategory, searchQuery]);
	const selectedItemForColors = import_react.useMemo(() => {
		if (activeCategory === "tops") return findWardrobeItem("tops", wardrobe.topId);
		if (activeCategory === "bottoms") return findWardrobeItem("bottoms", wardrobe.bottomId);
		if (activeCategory === "shoes") return findWardrobeItem("shoes", wardrobe.shoeId);
		if (activeCategory === "hairstyles") return findWardrobeItem("hairstyles", wardrobe.hairId);
		if (activeCategory === "hats") return wardrobe.hatId ? findWardrobeItem("hats", wardrobe.hatId) : void 0;
		return findWardrobeItem("accessories", focusedAccId);
	}, [
		activeCategory,
		wardrobe,
		focusedAccId
	]);
	const selectedColorId = import_react.useMemo(() => {
		if (!selectedItemForColors) return "";
		if (activeCategory === "tops") return wardrobe.topColorId;
		if (activeCategory === "bottoms") return wardrobe.bottomColorId;
		if (activeCategory === "shoes") return wardrobe.shoeColorId;
		if (activeCategory === "hairstyles") return wardrobe.hairColorId;
		if (activeCategory === "hats") return wardrobe.hatColorId;
		return wardrobe.accessories.find((a) => a.itemId === selectedItemForColors.id)?.colorId ?? selectedItemForColors.colors[0]?.id ?? "";
	}, [
		activeCategory,
		selectedItemForColors,
		wardrobe
	]);
	const handleEquipItem = (item) => {
		const defaultCol = item.colors[0]?.id ?? "default";
		if (activeCategory === "tops") updateWardrobe((w) => ({
			...w,
			topId: item.id,
			topColorId: defaultCol
		}));
		else if (activeCategory === "bottoms") updateWardrobe((w) => ({
			...w,
			bottomId: item.id,
			bottomColorId: defaultCol
		}));
		else if (activeCategory === "shoes") updateWardrobe((w) => ({
			...w,
			shoeId: item.id,
			shoeColorId: defaultCol
		}));
		else if (activeCategory === "hairstyles") updateWardrobe((w) => ({
			...w,
			hairId: item.id,
			hairColorId: defaultCol
		}));
		else if (activeCategory === "hats") updateWardrobe((w) => w.hatId === item.id ? {
			...w,
			hatId: null
		} : {
			...w,
			hatId: item.id,
			hatColorId: defaultCol
		});
		else {
			setFocusedAccId(item.id);
			updateWardrobe((w) => {
				const exists = w.accessories.some((a) => a.itemId === item.id);
				return {
					...w,
					accessories: exists ? w.accessories.filter((a) => a.itemId !== item.id) : [...w.accessories, {
						itemId: item.id,
						colorId: defaultCol
					}]
				};
			});
		}
	};
	const handleSelectColor = (colorId) => {
		if (!selectedItemForColors) return;
		if (activeCategory === "tops") updateWardrobe((w) => ({
			...w,
			topColorId: colorId
		}));
		else if (activeCategory === "bottoms") updateWardrobe((w) => ({
			...w,
			bottomColorId: colorId
		}));
		else if (activeCategory === "shoes") updateWardrobe((w) => ({
			...w,
			shoeColorId: colorId
		}));
		else if (activeCategory === "hairstyles") updateWardrobe((w) => ({
			...w,
			hairColorId: colorId
		}));
		else if (activeCategory === "hats") updateWardrobe((w) => ({
			...w,
			hatColorId: colorId
		}));
		else updateWardrobe((w) => {
			const exists = w.accessories.some((a) => a.itemId === selectedItemForColors.id);
			return {
				...w,
				accessories: exists ? w.accessories.map((a) => a.itemId === selectedItemForColors.id ? {
					...a,
					colorId
				} : a) : [...w.accessories, {
					itemId: selectedItemForColors.id,
					colorId
				}]
			};
		});
	};
	const isItemEquipped = (item) => {
		if (activeCategory === "tops") return wardrobe.topId === item.id;
		if (activeCategory === "bottoms") return wardrobe.bottomId === item.id;
		if (activeCategory === "shoes") return wardrobe.shoeId === item.id;
		if (activeCategory === "hairstyles") return wardrobe.hairId === item.id;
		if (activeCategory === "hats") return wardrobe.hatId === item.id;
		return wardrobe.accessories.some((a) => a.itemId === item.id);
	};
	const handleRandomize = () => {
		const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
		const top = pick(ALL_WARDROBE_ITEMS.tops);
		const bot = pick(ALL_WARDROBE_ITEMS.bottoms);
		const shoe = pick(ALL_WARDROBE_ITEMS.shoes);
		const hair = pick(ALL_WARDROBE_ITEMS.hairstyles);
		const hat = Math.random() > .35 ? pick(ALL_WARDROBE_ITEMS.hats) : null;
		const acc1 = pick(ALL_WARDROBE_ITEMS.accessories);
		const acc2 = pick(ALL_WARDROBE_ITEMS.accessories);
		const accs = acc1.id === acc2.id ? [{
			itemId: acc1.id,
			colorId: pick(acc1.colors).id
		}] : [{
			itemId: acc1.id,
			colorId: pick(acc1.colors).id
		}, {
			itemId: acc2.id,
			colorId: pick(acc2.colors).id
		}];
		updateWardrobe((prev) => ({
			topId: top.id,
			topColorId: pick(top.colors).id,
			bottomId: bot.id,
			bottomColorId: pick(bot.colors).id,
			hatId: hat ? hat.id : null,
			hatColorId: hat ? pick(hat.colors).id : "black",
			shoeId: shoe.id,
			shoeColorId: pick(shoe.colors).id,
			hairId: hair.id,
			hairColorId: pick(hair.colors).id,
			accessories: accs,
			fitScales: prev.fitScales
		}));
		showToast("تم تنسيق إطلالة عشوائية جديدة!");
	};
	const handleSelectGender = (style) => {
		const FEMININE_ONLY_HAIRS = /* @__PURE__ */ new Set([
			"long_center_part",
			"long_wavy_shoulders",
			"high_ponytail",
			"low_ponytail",
			"side_ponytail",
			"twin_short_chest_braids",
			"twin_long_waist_braids",
			"high_twintails",
			"low_twintails",
			"single_french_braid",
			"twin_french_braids",
			"blonde_long_straight",
			"pink_long_wavy",
			"long_short_bangs",
			"long_side_bangs",
			"long_front_bangs",
			"long_straight_with_bangs",
			"big_bow_hair"
		]);
		const MASC_DEFAULT_HAIRS = /* @__PURE__ */ new Set(["very_short_with_bangs", "short_straight_neck"]);
		if (style === "masculine") {
			if (FEMININE_ONLY_HAIRS.has(wardrobe.hairId)) updateWardrobe((prev) => ({
				...prev,
				hairId: "very_short_with_bangs"
			}));
			setCharacter((prev) => ({
				...prev,
				genderStyle: "masculine",
				bodyBuild: "balanced",
				heightScale: 1.04,
				shoulderWidth: 1.12,
				waistWidth: 1.02,
				hipWidth: .97,
				shoulderSlope: .012,
				faceShape: "square",
				eyeStyle: "sharp_male",
				eyebrowStyle: "bold",
				noseStyle: "prominent",
				mouthStyle: prev.mouthStyle === "smile" ? "confident" : prev.mouthStyle ?? "confident",
				facialHair: "none"
			}));
		} else if (style === "feminine") {
			if (MASC_DEFAULT_HAIRS.has(wardrobe.hairId)) updateWardrobe((prev) => ({
				...prev,
				hairId: "long_center_part"
			}));
			setCharacter((prev) => ({
				...prev,
				genderStyle: "feminine",
				bodyBuild: "agile",
				heightScale: .96,
				shoulderWidth: .9,
				waistWidth: .84,
				hipWidth: 1.08,
				shoulderSlope: -.024,
				faceShape: "oval",
				eyeStyle: "determined",
				eyebrowStyle: "arched",
				noseStyle: "delicate",
				mouthStyle: prev.mouthStyle ?? "smile",
				facialHair: "none"
			}));
		} else setCharacter((prev) => ({
			...prev,
			genderStyle: "neutral",
			bodyBuild: "balanced",
			heightScale: 1,
			shoulderWidth: 1,
			waistWidth: .96,
			hipWidth: 1,
			shoulderSlope: -.008,
			faceShape: "oval",
			eyeStyle: "determined",
			eyebrowStyle: "straight",
			noseStyle: "defined",
			facialHair: "none"
		}));
	};
	const activeFitKey = import_react.useMemo(() => {
		if (activeCategory === "tops") return "tops";
		if (activeCategory === "bottoms") return "bottoms";
		if (activeCategory === "hats") return wardrobe.hatId ? "hats" : null;
		if (activeCategory === "shoes") return "shoes";
		if (activeCategory === "accessories" && focusedAccId === "multi_joint_scarf" && wardrobe.accessories.some((a) => a.itemId === "multi_joint_scarf")) return "scarf";
		return null;
	}, [
		activeCategory,
		focusedAccId,
		wardrobe.accessories,
		wardrobe.hatId
	]);
	const handleChangeFit = (key, value) => {
		const lim = FIT_SCALE_LIMITS[key];
		const clamped = Math.min(lim.max, Math.max(lim.min, Math.round(value * 100) / 100));
		updateWardrobe((w) => ({
			...w,
			fitScales: {
				...w.fitScales ?? {},
				[key]: clamped
			}
		}));
	};
	const handleSave = () => {
		if (!isPermissionGranted("storage")) pushAppNotification({
			kind: "warning",
			titleAr: "صلاحية التخزين مرفوضة",
			bodyAr: "تم الحفظ مؤقتاً في الجلسة، فعّل صلاحية التخزين لضمان الحفظ الدائم.",
			titleEn: "Storage Permission Denied",
			bodyEn: "Enable storage permission for persistent saves.",
			route: "studio"
		});
		try {
			const normalized = {
				...latestCharacterRef.current,
				nameAr: normalizeCharacterName(latestCharacterRef.current.nameAr)
			};
			latestCharacterRef.current = normalized;
			setCharacter(normalized);
			saveCharacterConfig(normalized);
			onSaveAndActivate(normalized);
			showToast("تم حفظ وتفعيل الشخصية");
			pushAppNotification({
				kind: "success",
				titleAr: "تم حفظ الشخصية",
				bodyAr: `تم حفظ وتفعيل "${normalized.nameAr}" بنجاح.`,
				titleEn: "Character Saved",
				bodyEn: `${normalized.nameAr} saved and activated.`,
				route: "studio"
			});
		} catch (err) {
			const msg = err instanceof Error ? err.message : "فشل حفظ بيانات الشخصية.";
			showToast(msg);
			pushAppNotification({
				kind: "error",
				titleAr: "فشل حفظ الشخصية",
				bodyAr: msg,
				titleEn: "Save Failed",
				bodyEn: msg,
				route: "studio"
			});
		}
	};
	const handleBack = () => {
		if (!isDeletedRef.current) saveCharacterConfig(latestCharacterRef.current);
		onBack();
	};
	const handleResetCamera = () => {
		const cam = cameraRef.current;
		const ctrl = controlsRef.current;
		if (!cam || !ctrl) return;
		const { dist, targetYOffset } = getResponsiveDistance(3.25);
		const targetY = .9 + targetYOffset;
		ctrl.target.set(0, targetY, 0);
		cam.position.set(0, targetY + .16, dist);
		ctrl.update();
	};
	const renderWardrobeContent = () => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: `flex min-h-0 flex-1 flex-col ${isLandscapeMobile ? "gap-2 overflow-y-auto overscroll-contain touch-pan-y p-2 [scrollbar-color:#08eaa0_#081519] [scrollbar-width:thin]" : "gap-2.5 overflow-hidden p-2.5"}`,
		style: isLandscapeMobile ? { WebkitOverflowScrolling: "touch" } : void 0,
		onWheel: (e) => e.stopPropagation(),
		onPointerDown: (e) => e.stopPropagation(),
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "relative shrink-0",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, { className: "pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
					type: "text",
					value: searchQuery,
					onChange: (e) => setSearchQuery(e.target.value),
					placeholder: `ابحث في ${WARDROBE_CATEGORY_META.find((m) => m.id === activeCategory)?.shortAr ?? ""}...`,
					className: "w-full rounded-[4px] border border-[#2c3b42] bg-[#091318] py-1.5 pr-8 pl-2.5 text-xs text-white placeholder-white/40 focus:border-[#08eaa0] focus:outline-none"
				})]
			}),
			selectedItemForColors && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "shrink-0 rounded-[4px] border border-[#08eaa0]/30 bg-[#081519] p-2",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mb-1.5 flex items-center justify-between gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "truncate text-[11px] font-bold text-white",
						children: selectedItemForColors.nameAr
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "shrink-0 text-[10px] text-[#08eaa0]",
						children: resolveWardrobeColor(selectedItemForColors, selectedColorId).labelAr
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "flex flex-wrap items-center gap-1.5",
					children: selectedItemForColors.colors.map((col) => {
						const active = col.id === selectedColorId;
						return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							title: col.labelAr,
							"aria-label": `لون ${col.labelAr}`,
							onClick: () => handleSelectColor(col.id),
							className: `h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 ${active ? "scale-110 border-[#08eaa0] shadow-[0_0_8px_rgba(8,234,160,0.65)]" : "border-white/30"}`,
							style: { background: col.secondary && col.pattern ? `linear-gradient(135deg, ${col.primary} 50%, ${col.secondary} 50%)` : col.primary }
						}, col.id);
					})
				})]
			}),
			activeFitKey && (() => {
				const lim = FIT_SCALE_LIMITS[activeFitKey];
				const val = getWardrobeFitScale(wardrobe, activeFitKey);
				return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "shrink-0 rounded-[4px] border border-[#08eaa0]/30 bg-[#081519] px-2.5 py-2",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "mb-1 flex items-center justify-between gap-2 text-[11px]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "font-bold text-white/90",
								children: lim.labelAr
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "font-bold text-[#08eaa0]",
									children: [Math.round(val * 100), "%"]
								}), Math.abs(val - lim.default) > .005 && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => handleChangeFit(activeFitKey, lim.default),
									className: "rounded-[3px] border border-[#08eaa0]/35 px-1.5 py-0.5 text-[9px] font-bold text-white/75 hover:border-[#08eaa0] hover:text-[#08eaa0]",
									children: "إعادة"
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "range",
							"aria-label": lim.labelAr,
							min: lim.min,
							max: lim.max,
							step: .01,
							value: val,
							onChange: (e) => handleChangeFit(activeFitKey, Number(e.target.value)),
							className: "h-1.5 w-full cursor-pointer accent-[#08eaa0]"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "mt-0.5 flex justify-between text-[9px] text-white/40",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "ضيق" }),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "عادي" }),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "واسع" })
							]
						})
					]
				});
			})(),
			activeCategory === "hats" && wardrobe.hatId && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
				type: "button",
				onClick: () => updateWardrobe((w) => ({
					...w,
					hatId: null
				})),
				className: "shrink-0 rounded-[4px] border border-red-400/40 bg-red-950/35 py-1 text-[11px] font-bold text-red-200 hover:bg-red-900/45",
				children: "إزالة القبعة الحالية"
			}),
			activeCategory === "accessories" && wardrobe.accessories.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
				type: "button",
				onClick: () => updateWardrobe((w) => ({
					...w,
					accessories: []
				})),
				className: "shrink-0 rounded-[4px] border border-red-400/40 bg-red-950/35 py-1 text-[11px] font-bold text-red-200 hover:bg-red-900/45",
				children: [
					"إزالة جميع الإكسسوارات (",
					wardrobe.accessories.length,
					")"
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: isLandscapeMobile ? "shrink-0" : "min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y pl-1 pr-0.5 [scrollbar-color:#08eaa0_#081519] [scrollbar-width:thin]",
				style: isLandscapeMobile ? void 0 : { WebkitOverflowScrolling: "touch" },
				onWheel: (e) => e.stopPropagation(),
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid grid-cols-2 gap-1.5 pb-6 content-start",
					children: [activeCategoryItems.map((item) => {
						const equipped = isItemEquipped(item);
						const colInfo = equipped ? resolveWardrobeColor(item, activeCategory === "tops" ? wardrobe.topColorId : activeCategory === "bottoms" ? wardrobe.bottomColorId : activeCategory === "shoes" ? wardrobe.shoeColorId : activeCategory === "hairstyles" ? wardrobe.hairColorId : activeCategory === "hats" ? wardrobe.hatColorId : wardrobe.accessories.find((a) => a.itemId === item.id)?.colorId) : item.colors[0];
						return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => handleEquipItem(item),
							className: `group flex flex-col justify-between gap-1 rounded-[4px] border p-2 text-right transition-all ${equipped ? "border-[#08eaa0] bg-[#0a231c] shadow-[0_0_10px_rgba(8,234,160,0.22)]" : "border-[#25363d] bg-[#091216] hover:border-[#08eaa0]/65"}`,
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex w-full items-start justify-between gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(WardrobeItemThumbnail, {
										category: activeCategory,
										itemId: item.id,
										primary: colInfo?.primary ?? "#ffffff",
										secondary: colInfo?.secondary,
										accent: colInfo?.secondary ?? "#08eaa0"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-col items-end gap-1",
										children: [item.hasCloth && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "rounded bg-[#08eaa0]/15 px-1 text-[9px] font-bold text-[#08eaa0]",
											children: "قماش"
										}), equipped && /* @__PURE__ */ import_jsx_runtime.jsx(Check, {
											className: "h-3.5 w-3.5 text-[#08eaa0]",
											"aria-hidden": "true"
										})]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "line-clamp-2 text-[11px] font-bold leading-snug text-white group-hover:text-[#08eaa0]",
									children: item.nameAr
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[9px] text-white/45",
									children: item.colors.length === 1 ? "لون واحد" : item.colors.length === 2 ? "لونان" : item.colors.length <= 10 ? `${item.colors.length} ألوان` : `${item.colors.length} لوناً`
								})
							]
						}, item.id);
					}), activeCategoryItems.length === 0 && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "col-span-2 py-8 text-center text-xs text-white/50",
						children: "لا توجد عناصر مطابقة للبحث"
					})]
				})
			})
		]
	});
	const renderToolContent = () => {
		if (activeTool === "info") return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "space-y-3 p-3",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-1",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("label", {
							className: "text-[11px] font-bold text-[#5eb086]",
							children: "اسم الشخصية"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: character.nameAr,
							placeholder: DEFAULT_UNNAMED_CHARACTER,
							maxLength: 40,
							onChange: (e) => setCharacter((prev) => ({
								...prev,
								nameAr: e.target.value
							})),
							onBlur: (e) => {
								const next = normalizeCharacterName(e.target.value);
								if (e.target.value !== next) setCharacter((prev) => ({
									...prev,
									nameAr: next
								}));
							},
							className: "w-full rounded-[4px] border border-[#2c3b42] bg-[#081317] px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-[#08eaa0] focus:outline-none"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-[10px] text-white/50",
							children: [
								"إذا تُرك الاسم فارغاً فسيُحفظ تلقائياً باسم «",
								DEFAULT_UNNAMED_CHARACTER,
								"»."
							]
						})
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-[4px] border border-[#08eaa0]/25 bg-[#071518] p-2.5 text-[11px] leading-relaxed text-white/75",
					children: [
						"إجمالي خزانة كارين: ",
						/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
							className: "text-[#08eaa0]",
							children: WARDROBE_COUNTS.total
						}),
						" قطعة (",
						WARDROBE_COUNTS.tops,
						" قميص/فستان، ",
						WARDROBE_COUNTS.bottoms,
						" بنطال/شورت،",
						" ",
						WARDROBE_COUNTS.shoes,
						" حذاء حديث، ",
						WARDROBE_COUNTS.hairstyles,
						" تسريحة،",
						" ",
						WARDROBE_COUNTS.hats,
						" قبعة، ",
						WARDROBE_COUNTS.accessories,
						" إكسسوار)."
					]
				}),
				onDeleteCharacter && character.id !== "karin_main" && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: () => {
						isDeletedRef.current = true;
						onDeleteCharacter(character.id);
					},
					className: "inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-red-400/50 bg-red-950/35 py-2 text-xs font-bold text-red-200 hover:bg-red-900/50",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "حذف هذه الشخصية" })]
				})
			]
		});
		if (activeTool === "body") {
			const activeGender = character.genderStyle ?? "neutral";
			const activeShape = character.faceShape ?? "oval";
			const activeEye = character.eyeStyle ?? "determined";
			const activeBrow = character.eyebrowStyle ?? "straight";
			const activeNose = character.noseStyle ?? "defined";
			const activeMouth = character.mouthStyle ?? "confident";
			const activeBeard = character.facialHair ?? "none";
			const focusFaceCamera = () => {
				const cam = cameraRef.current;
				const ctrl = controlsRef.current;
				if (!cam || !ctrl) return;
				ctrl.target.set(0, 1.54, 0);
				cam.position.set(0, 1.56, 1.05);
				ctrl.update();
			};
			const renderChipGroup = (title, options, selected, onSelect) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: "mb-1 text-[11px] font-bold text-[#5eb086]",
				children: title
			}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "flex flex-wrap gap-1",
				children: options.map((opt) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					onClick: () => onSelect(opt.id),
					className: `rounded-[4px] border px-2 py-0.5 text-[10px] font-bold transition-colors ${selected === opt.id ? "border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]" : "border-[#25363d] bg-[#091216] text-white/75 hover:border-[#08eaa0]/60"}`,
					children: opt.label
				}, opt.id))
			})] });
			return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-3 p-3 text-xs",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex gap-1.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: focusFaceCamera,
							className: "flex-1 rounded-[4px] border border-[#08eaa0]/45 bg-[#081b18] py-1 text-[10px] font-bold text-[#08eaa0] hover:bg-[#0f3429]",
							children: "تقريب الوجه"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: handleResetCamera,
							className: "flex-1 rounded-[4px] border border-[#2c3b42] bg-[#091318] py-1 text-[10px] font-bold text-white/80 hover:border-[#08eaa0]",
							children: "عرض كامل"
						})]
					}),
					renderChipGroup("نوع الملامح", GENDER_FACE_OPTIONS, activeGender, handleSelectGender),
					renderChipGroup("شكل الوجه", FACE_SHAPE_OPTIONS, activeShape, (faceShape) => setCharacter((prev) => ({
						...prev,
						faceShape
					}))),
					renderChipGroup("شكل العيون", EYE_STYLE_OPTIONS, activeEye, (eyeStyle) => setCharacter((prev) => ({
						...prev,
						eyeStyle
					}))),
					renderChipGroup("الحواجب", EYEBROW_OPTIONS, activeBrow, (eyebrowStyle) => setCharacter((prev) => ({
						...prev,
						eyebrowStyle
					}))),
					renderChipGroup("الأنف", NOSE_OPTIONS, activeNose, (noseStyle) => setCharacter((prev) => ({
						...prev,
						noseStyle
					}))),
					renderChipGroup("الفم والتعبير", MOUTH_OPTIONS, activeMouth, (mouthStyle) => setCharacter((prev) => ({
						...prev,
						mouthStyle
					}))),
					renderChipGroup("الذقن / اللحية", FACIAL_HAIR_OPTIONS, activeBeard, (facialHair) => setCharacter((prev) => ({
						...prev,
						facialHair
					}))),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mb-1.5 text-[11px] font-bold text-[#5eb086]",
						children: "لون البشرة"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "flex flex-wrap gap-1.5",
						children: SKIN_SWATCHES.map((hex) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => setCharacter((prev) => ({
								...prev,
								skinColor: hex
							})),
							className: `h-6 w-6 rounded-full border-2 ${character.skinColor === hex ? "border-[#08eaa0]" : "border-white/25"}`,
							style: { backgroundColor: hex }
						}, hex))
					})] }),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mb-1.5 text-[11px] font-bold text-[#5eb086]",
						children: "لون العينين"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "flex flex-wrap gap-1.5",
						children: EYE_SWATCHES.map((hex) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => setCharacter((prev) => ({
								...prev,
								eyeColor: hex
							})),
							className: `h-6 w-6 rounded-full border-2 ${character.eyeColor === hex ? "border-[#08eaa0]" : "border-white/25"}`,
							style: { backgroundColor: hex }
						}, hex))
					})] }),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "border-t border-white/10 pt-2 space-y-2.5",
						children: [
							[
								"heightScale",
								"الطول",
								.88,
								1.12,
								1,
								"أقصر",
								"أطول"
							],
							[
								"headScale",
								"حجم الرأس",
								.9,
								1.1,
								1,
								"أصغر",
								"أكبر"
							],
							[
								"shoulderWidth",
								"عرض الأكتاف",
								.88,
								1.16,
								1,
								"أضيق",
								"أعرض"
							],
							[
								"waistWidth",
								"عرض الخصر",
								.84,
								1.12,
								.96,
								"أضيق",
								"أعرض"
							],
							[
								"hipWidth",
								"عرض الورك",
								.88,
								1.14,
								1,
								"أضيق",
								"أعرض"
							]
						].map(([key, label, min, max, fallback, minLabel, maxLabel]) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-1",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex justify-between text-[11px] text-white/80",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: label }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "text-[#08eaa0]",
										dir: "ltr",
										children: [Math.round((character[key] ?? fallback) * 100), "%"]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "range",
									dir: "ltr",
									"aria-label": label,
									min,
									max,
									step: .01,
									value: character[key] ?? fallback,
									onChange: (e) => setCharacter((prev) => ({
										...prev,
										[key]: Number(e.target.value)
									})),
									className: "w-full accent-[#08eaa0]"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex justify-between text-[9.5px] text-white/45",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: maxLabel }),
										/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "متوازن" }),
										/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: minLabel })
									]
								})
							]
						}, key))
					})
				]
			});
		}
		if (activeTool === "wind") return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "space-y-3 p-3 text-xs",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-1",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex justify-between text-[11px] text-white/85",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "قوة الرياح (محاكاة Verlet)" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "text-[#08eaa0]",
							children: [Math.round(windStrength * 100), "%"]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
						type: "range",
						min: 0,
						max: 1.8,
						step: .05,
						value: windStrength,
						onChange: (e) => setWindStrength(Number(e.target.value)),
						className: "w-full accent-[#08eaa0]"
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-[11px] leading-relaxed text-white/60",
					children: "الرياح تحرّك الملابس الفضفاضة، الوشاح، الرداء، الفساتين، التنانير والشعر الطويل مع تصادم الجسم والأرض."
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: () => setWireframe((v) => !v),
					className: `inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border py-2 text-xs font-bold ${wireframe ? "border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]" : "border-[#2c3b42] bg-[#091318] text-white"}`,
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(Grid2x2, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: wireframe ? "إيقاف الشبكة السلكية" : "عرض الشبكة السلكية" })]
				})
			]
		});
		if (activeTool === "export") {
			const handleExportGlb = () => {
				if (isExportingGlb) return;
				setIsExportingGlb(true);
				exportCharacterAsGlb(latestCharacterRef.current).then(({ filename, byteLength }) => {
					const mb = (byteLength / 1048576).toFixed(2);
					showToast(`تم تنزيل ${filename} (${mb} MB)`);
					pushAppNotification({
						kind: "success",
						titleAr: "تم تنزيل GLB بنجاح",
						bodyAr: `تم تصدير وتنزيل الملف "${filename}" بحجم ${mb} ميجابايت مع تضمين جميع الخامات.`,
						titleEn: "GLB Downloaded",
						bodyEn: `Exported ${filename} (${mb} MB) with embedded textures.`,
						route: "studio"
					});
				}).catch((err) => {
					const reason = err instanceof Error ? err.message : "تعذر تصدير ملف GLB، حاول مرة أخرى.";
					showToast(`فشل تصدير GLB: ${reason}`);
					pushAppNotification({
						kind: "error",
						titleAr: "فشل تنزيل GLB",
						bodyAr: reason,
						titleEn: "GLB Export Failed",
						bodyEn: reason,
						route: "studio"
					});
				}).finally(() => {
					setIsExportingGlb(false);
				});
			};
			return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-2 p-3",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: handleSave,
						className: "inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] bg-[#08eaa0] py-2 text-xs font-extrabold text-[#04100d]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Save, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "حفظ وتفعيل الشخصية" })]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						disabled: isExportingGlb,
						onClick: handleExportGlb,
						className: "inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#08eaa0]/45 bg-[#081b18] py-2 text-xs font-bold text-[#08eaa0] disabled:opacity-60",
						children: [isExportingGlb ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "h-3.5 w-3.5 animate-spin" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isExportingGlb ? "جارٍ تجهيز وتصدير GLB..." : "تصدير ملف GLB" })]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => {
							try {
								const { filename } = exportCharacterAsJson(latestCharacterRef.current);
								showToast(`تم تصدير ${filename}`);
								pushAppNotification({
									kind: "success",
									titleAr: "تم تنزيل JSON",
									bodyAr: `تم حفظ إعدادات الشخصية في الملف "${filename}".`,
									titleEn: "JSON Exported",
									bodyEn: `Saved character preset to ${filename}.`,
									route: "studio"
								});
							} catch (err) {
								const msg = err instanceof Error ? err.message : "فشل تصدير ملف JSON.";
								showToast(msg);
								pushAppNotification({
									kind: "error",
									titleAr: "فشل تصدير JSON",
									bodyAr: msg,
									titleEn: "JSON Export Failed",
									bodyEn: msg,
									route: "studio"
								});
							}
						},
						className: "inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#2c3b42] bg-[#091318] py-2 text-xs font-bold text-white",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(FileJson, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "تصدير ملف JSON" })]
					})
				]
			});
		}
		return null;
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#050b0e] text-white",
		dir: "rtl",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("header", {
				className: `relative z-20 flex shrink-0 items-center justify-between gap-2 border-b border-[#08eaa0]/25 bg-[#050b0e]/95 ${isLandscapeMobile ? "h-10 px-2" : "h-12 px-2.5 sm:px-4"}`,
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx(CsEmeraldLine, { position: "bottom" }),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex min-w-0 items-center gap-2",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: handleBack,
								"aria-label": "رجوع",
								title: "رجوع إلى الشخصيات المصممة",
								className: `inline-flex shrink-0 items-center justify-center gap-1 rounded-[4px] border border-[#2c3b42] bg-[#0a1418] text-xs font-bold text-white hover:border-[#08eaa0] hover:text-[#08eaa0] ${isLandscapeMobile ? "h-7 px-2 text-[10.5px]" : "px-2 py-1 sm:px-2.5"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, { className: "h-3.5 w-3.5 text-[#08eaa0]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "رجوع" })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: `truncate font-extrabold tracking-wide text-[#08eaa0] ${isLandscapeMobile ? "text-[11px]" : "hidden text-xs sm:inline sm:text-sm"}`,
								children: "استوديو كارين"
							}),
							!isLandscapeMobile && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "hidden text-[11px] text-white/50 md:inline",
								children: [
									"· ",
									WARDROBE_COUNTS.total,
									" قطعة ملابس وتسريحات وإكسسوارات"
								]
							}),
							autoSavedFlash && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "inline-flex shrink-0 items-center gap-0.5 rounded bg-[#08eaa0]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#08eaa0]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Check, {
									className: "h-3 w-3",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: isLandscapeMobile ? "hidden" : "hidden sm:inline",
									children: "محفوظ"
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "flex shrink-0 items-center gap-1 rounded-[4px] border border-[#2c3b42] bg-[#081317] p-0.5",
						role: "group",
						"aria-label": "اختيار الجنس",
						children: [{
							id: "feminine",
							label: "أنثوي"
						}, {
							id: "masculine",
							label: "ذكوري"
						}].map((g) => {
							const isSelected = g.id === "masculine" ? character.genderStyle === "masculine" : character.genderStyle !== "masculine";
							return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => handleSelectGender(g.id),
								className: `rounded-[3px] font-bold transition-colors ${isLandscapeMobile ? "px-2 py-0.5 text-[10.5px]" : "px-2.5 py-1 text-[11px]"} ${isSelected ? "bg-[#08eaa0] text-[#04100d]" : "text-white/75 hover:bg-[#0f2429] hover:text-white"}`,
								children: g.label
							}, g.id);
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex shrink-0 items-center gap-1.5",
						children: [
							statusNote && !isLandscapeMobile && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "hidden rounded bg-[#08eaa0]/15 px-2 py-0.5 text-[11px] font-bold text-[#08eaa0] lg:inline",
								children: statusNote
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: handleRandomize,
								title: "تنسيق عشوائي",
								"aria-label": "تنسيق عشوائي",
								className: `inline-flex items-center justify-center gap-1 rounded-[4px] border border-[#2c3b42] bg-[#0a1418] text-xs font-bold text-white hover:border-[#08eaa0] hover:text-[#08eaa0] ${isLandscapeMobile ? "h-7 w-7 p-0" : "px-2 py-1 sm:px-2.5"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Shuffle, { className: "h-3.5 w-3.5" }), !isLandscapeMobile && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "hidden sm:inline",
									children: "عشوائي"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: handleSave,
								title: "حفظ",
								"aria-label": "حفظ",
								className: `inline-flex items-center justify-center gap-1 rounded-[4px] border border-[#08eaa0]/65 bg-[#0a231c] text-xs font-bold text-[#08eaa0] hover:bg-[#0f3429] ${isLandscapeMobile ? "h-7 w-7 p-0" : "px-2 py-1 sm:px-2.5"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Save, { className: "h-3.5 w-3.5" }), !isLandscapeMobile && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "hidden sm:inline",
									children: "حفظ"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => {
									const normalized = {
										...latestCharacterRef.current,
										nameAr: normalizeCharacterName(latestCharacterRef.current.nameAr)
									};
									latestCharacterRef.current = normalized;
									saveCharacterConfig(normalized);
									onEnterWorldWithCharacter(normalized);
								},
								className: `inline-flex items-center gap-1 rounded-[4px] bg-[#08eaa0] font-extrabold text-[#04100d] hover:brightness-110 ${isLandscapeMobile ? "h-7 px-2 text-[11px]" : "px-2.5 py-1 text-xs"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Play, { className: "h-3 w-3 fill-current" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "تجربة" })]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "relative flex min-h-0 flex-1 overflow-hidden",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						ref: viewportRef,
						className: "absolute inset-0 h-full w-full",
						style: { background: "radial-gradient(circle at 50% 42%, #0e2426 0%, #050b0e 65%, #030709 100%)" }
					}),
					isModelLoading && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						role: "status",
						"aria-live": "polite",
						className: "pointer-events-none absolute inset-0 z-10 flex items-center justify-center",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2 rounded-full border border-[#08eaa0]/45 bg-[#050b0e]/95 px-4 py-2 text-xs font-bold text-[#08eaa0] shadow-[0_8px_28px_rgba(0,0,0,0.65)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, {
								className: "h-4 w-4 animate-spin",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "جارٍ تحميل الشخصية..." })]
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("aside", {
						className: `relative z-20 h-full shrink-0 ${isLandscapeMobile ? "flex" : "hidden md:flex"}`,
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: `flex h-full min-h-0 flex-col border-l border-[#08eaa0]/25 bg-[#050b0e] ${isLandscapeMobile ? "w-[62px]" : "w-[76px]"}`,
							children: [!isLandscapeMobile && /* @__PURE__ */ import_jsx_runtime.jsx(CsPanelTitle, {
								title: "الأقسام",
								compact: true
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: `flex min-h-0 flex-1 flex-col items-center overflow-y-auto overscroll-contain touch-pan-y [scrollbar-color:#08eaa0_#081519] [scrollbar-width:thin] ${isLandscapeMobile ? "gap-1 py-1.5" : "gap-2 py-2"}`,
								style: { WebkitOverflowScrolling: "touch" },
								onWheel: (e) => e.stopPropagation(),
								children: [WARDROBE_CATEGORY_META.map((cat) => {
									const Icon = CATEGORY_ICONS[cat.id];
									const active = wardrobePopupOpen && activeCategory === cat.id;
									return /* @__PURE__ */ import_jsx_runtime.jsx(CsTokenBox, {
										active,
										rarity: active ? "emerald" : "none",
										size: isLandscapeMobile ? "xs" : "md",
										title: cat.labelAr,
										onClick: () => {
											if (wardrobePopupOpen && activeCategory === cat.id) setWardrobePopupOpen(false);
											else {
												setActiveCategory(cat.id);
												setSearchQuery("");
												setWardrobePopupOpen(true);
												setActiveTool(null);
												focusCameraForCategory(cat.id);
											}
										},
										children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-col items-center justify-center gap-0.5 text-center",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx(Icon, { className: `${isLandscapeMobile ? "h-3 w-3" : "h-4 w-4"} ${active ? "text-[#08eaa0]" : "text-white/75"}` }),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: `font-bold leading-none text-white/90 ${isLandscapeMobile ? "text-[7.5px]" : "text-[9px]"}`,
													children: cat.shortAr
												}),
												!isLandscapeMobile && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[8px] text-[#08eaa0]/80",
													children: WARDROBE_COUNTS[cat.id]
												})
											]
										})
									}, cat.id);
								}), isLandscapeMobile && /* @__PURE__ */ import_jsx_runtime.jsx(CsTokenBox, {
									active: Boolean(activeTool),
									rarity: activeTool ? "emerald" : "none",
									size: "xs",
									title: "أدوات الاستوديو",
									onClick: () => {
										if (activeTool) setActiveTool(null);
										else {
											setActiveTool("body");
											setWardrobePopupOpen(false);
										}
									},
									children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-col items-center justify-center gap-0.5 text-center",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(SlidersHorizontal, { className: `h-3 w-3 ${activeTool ? "text-[#08eaa0]" : "text-white/75"}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-[7.5px] font-bold leading-none text-white/90",
											children: "أدوات"
										})]
									})
								})]
							})]
						})
					}),
					wardrobePopupOpen && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						role: "dialog",
						"aria-label": WARDROBE_CATEGORY_META.find((m) => m.id === activeCategory)?.labelAr ?? "خزانة كارين",
						onWheel: (e) => e.stopPropagation(),
						onPointerDown: (e) => e.stopPropagation(),
						className: isLandscapeMobile ? "absolute top-2 bottom-2 left-2 z-30 flex w-[min(264px,34vw)] min-h-0 flex-col overflow-hidden rounded-[6px] border border-[#08eaa0]/55 bg-[#050b0e]/95 shadow-[0_18px_48px_rgba(0,0,0,0.85)]" : "absolute inset-x-2.5 bottom-2.5 z-30 flex h-[min(340px,46vh)] max-h-[calc(100%-20px)] min-h-0 flex-col overflow-hidden rounded-[6px] border border-[#08eaa0]/55 bg-[#050b0e] shadow-[0_20px_54px_rgba(0,0,0,0.82)] md:inset-x-auto md:top-3.5 md:right-[88px] md:bottom-auto md:h-[min(600px,calc(100%-28px))] md:w-[300px]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "relative flex shrink-0 items-center justify-between bg-[#081317] px-3 py-1.5 text-xs font-bold text-[#08eaa0]",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(CsEmeraldLine, { position: "top" }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "truncate",
									children: [
										WARDROBE_CATEGORY_META.find((m) => m.id === activeCategory)?.labelAr ?? "",
										" (",
										WARDROBE_COUNTS[activeCategory],
										")"
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setWardrobePopupOpen(false),
									className: "rounded-[4px] border border-[#08eaa0]/35 p-1 text-white/75 hover:border-[#08eaa0] hover:text-white",
									"aria-label": "إغلاق النافذة",
									children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "h-3.5 w-3.5" })
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx(CsEmeraldLine, { position: "bottom" })
							]
						}), renderWardrobeContent()]
					}),
					activeTool && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						role: "dialog",
						"aria-label": "أدوات الاستوديو",
						onWheel: (e) => e.stopPropagation(),
						onPointerDown: (e) => e.stopPropagation(),
						className: isLandscapeMobile ? "absolute top-2 bottom-2 left-2 z-30 flex w-[min(264px,34vw)] min-h-0 flex-col overflow-hidden rounded-[6px] border border-[#08eaa0]/55 bg-[#050b0e]/95 shadow-[0_18px_48px_rgba(0,0,0,0.85)]" : "absolute inset-x-2.5 bottom-2.5 z-30 flex max-h-[min(360px,50vh)] min-h-0 flex-col overflow-hidden rounded-[6px] border border-[#08eaa0]/55 bg-[#050b0e] shadow-[0_20px_54px_rgba(0,0,0,0.82)] md:inset-x-auto md:top-3.5 md:left-[76px] md:bottom-auto md:w-[272px] md:max-h-[calc(100%-28px)]",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "relative flex shrink-0 items-center justify-between bg-[#081317] px-3 py-1.5 text-xs font-bold text-[#5eb086]",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx(CsEmeraldLine, { position: "top" }),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: activeTool === "info" ? "بيانات الشخصية" : activeTool === "body" ? "الوجه والجسم" : activeTool === "wind" ? "الرياح والقماش" : "الحفظ والتصدير" }),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => setActiveTool(null),
										className: "rounded-[4px] border border-[#08eaa0]/35 p-1 text-white/75 hover:border-[#08eaa0] hover:text-white",
										"aria-label": "إغلاق النافذة",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "h-3.5 w-3.5" })
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(CsEmeraldLine, { position: "bottom" })
								]
							}),
							(isLandscapeMobile || !isDesktopMd) && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex shrink-0 gap-1 border-b border-white/10 p-1.5",
								children: [
									["info", "بيانات"],
									["body", "الوجه"],
									["wind", "الرياح"],
									["export", "تصدير"]
								].map(([tid, lbl]) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setActiveTool(tid),
									className: `flex-1 rounded-[4px] border py-1 text-[10.5px] font-bold ${activeTool === tid ? "border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]" : "border-white/15 bg-[#091216] text-white/70"}`,
									children: lbl
								}, tid))
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y pb-2 [scrollbar-color:#08eaa0_#081519] [scrollbar-width:thin]",
								style: { WebkitOverflowScrolling: "touch" },
								onWheel: (e) => e.stopPropagation(),
								children: renderToolContent()
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "pointer-events-none flex-1" }),
					!isLandscapeMobile && isDesktopMd && /* @__PURE__ */ import_jsx_runtime.jsx("aside", {
						className: "relative z-20 flex h-full shrink-0",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex h-full min-h-0 w-[64px] flex-col border-r border-[#08eaa0]/25 bg-[#050b0e]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(CsPanelTitle, {
								title: "أدوات",
								compact: true
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex min-h-0 flex-1 flex-col items-center gap-2 overflow-y-auto overscroll-contain touch-pan-y py-2 [scrollbar-color:#08eaa0_#081519] [scrollbar-width:thin]",
								style: { WebkitOverflowScrolling: "touch" },
								onWheel: (e) => e.stopPropagation(),
								children: [
									{
										id: "info",
										label: "بيانات",
										Icon: Info
									},
									{
										id: "body",
										label: "الوجه",
										Icon: User
									},
									{
										id: "wind",
										label: "الرياح",
										Icon: Wind
									},
									{
										id: "export",
										label: "تصدير",
										Icon: Download
									}
								].map(({ id, label, Icon }) => /* @__PURE__ */ import_jsx_runtime.jsx(CsTokenBox, {
									active: activeTool === id,
									size: "sm",
									title: label,
									onClick: () => {
										setActiveTool((cur) => cur === id ? null : id);
										setWardrobePopupOpen(false);
									},
									children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-col items-center gap-0.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Icon, { className: `h-3.5 w-3.5 ${activeTool === id ? "text-[#08eaa0]" : "text-white/75"}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-[8px] font-bold text-white/80",
											children: label
										})]
									})
								}, id))
							})]
						})
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("footer", {
				className: "relative z-20 flex shrink-0 flex-col border-t border-[#08eaa0]/25 bg-[#050b0e]",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx(CsEmeraldLine, { position: "top" }),
					!isLandscapeMobile && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center justify-between gap-1 overflow-x-auto border-b border-white/10 px-1.5 py-1.5 [scrollbar-width:none] md:hidden",
						children: [WARDROBE_CATEGORY_META.map((cat) => {
							const active = wardrobePopupOpen && activeCategory === cat.id;
							return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => {
									if (active) setWardrobePopupOpen(false);
									else {
										setActiveCategory(cat.id);
										setSearchQuery("");
										setWardrobePopupOpen(true);
										setActiveTool(null);
										focusCameraForCategory(cat.id);
									}
								},
								className: `shrink-0 rounded-[4px] border px-1.5 py-1 text-[9.5px] font-bold ${active ? "border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]" : "border-[#25363d] bg-[#091216] text-white/80"}`,
								children: cat.shortAr
							}, cat.id);
						}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => {
								if (activeTool) setActiveTool(null);
								else {
									setActiveTool("body");
									setWardrobePopupOpen(false);
								}
							},
							className: `shrink-0 rounded-[4px] border px-1.5 py-1 text-[9.5px] font-bold ${activeTool ? "border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]" : "border-[#25363d] bg-[#091216] text-white/80"}`,
							children: "أدوات"
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: `items-center justify-between gap-2 overflow-x-auto [scrollbar-width:none] ${isLandscapeMobile ? "flex h-9 px-2" : "hidden h-11 px-4 md:flex"}`,
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex shrink-0 items-center gap-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setIsPlaying((p) => !p),
								className: `inline-flex items-center justify-center rounded-[4px] border border-[#08eaa0]/45 bg-[#0a231c] text-[#08eaa0] ${isLandscapeMobile ? "h-6 w-6" : "h-7 w-7"}`,
								title: isPlaying ? "إيقاف الحركة" : "تشغيل الحركة",
								"aria-label": isPlaying ? "إيقاف الحركة" : "تشغيل الحركة",
								children: isPlaying ? /* @__PURE__ */ import_jsx_runtime.jsx(Pause, { className: "h-3 w-3" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Play, { className: "h-3 w-3" })
							}), ANIM_OPTIONS.map((a) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setAnimState(a.id),
								className: `shrink-0 rounded-[4px] border font-bold ${isLandscapeMobile ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"} ${animState === a.id ? "border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]" : "border-[#25363d] bg-[#091216] text-white/75 hover:border-[#08eaa0]/60"}`,
								children: a.label
							}, a.id))]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex shrink-0 items-center gap-1.5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setWindStrength((w) => w > .1 ? 0 : .75),
									title: windStrength > .1 ? "الرياح: فعّالة" : "الرياح: متوقفة",
									"aria-label": windStrength > .1 ? "الرياح: فعّالة" : "الرياح: متوقفة",
									className: `inline-flex items-center gap-1 rounded-[4px] border font-bold ${isLandscapeMobile ? "px-1.5 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"} ${windStrength > .1 ? "border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]" : "border-[#25363d] bg-[#091216] text-white/70"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Wind, { className: "h-3 w-3" }), !isLandscapeMobile && /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: windStrength > .1 ? "الرياح: فعّالة" : "الرياح: متوقفة" })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setAutoRotate((r) => !r),
									title: "دوران",
									"aria-label": "دوران",
									className: `inline-flex items-center gap-1 rounded-[4px] border font-bold ${isLandscapeMobile ? "px-1.5 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"} ${autoRotate ? "border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]" : "border-[#25363d] bg-[#091216] text-white/70"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCw, { className: "h-3 w-3" }), !isLandscapeMobile && /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "دوران" })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: handleResetCamera,
									title: "إعادة الكاميرا",
									"aria-label": "إعادة الكاميرا",
									className: `inline-flex items-center gap-1 rounded-[4px] border border-[#25363d] bg-[#091216] font-bold text-white/75 hover:border-[#08eaa0] ${isLandscapeMobile ? "px-1.5 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, { className: "h-3 w-3" }), !isLandscapeMobile && /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "إعادة الكاميرا" })]
								})
							]
						})]
					})
				]
			})
		]
	});
}
export { CharacterStudioEditor };
