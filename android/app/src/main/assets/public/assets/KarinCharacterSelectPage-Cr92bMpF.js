const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/CharacterStudioEditor-yGKsnXfu.js","assets/index-Lx786udi.js","assets/index-Di_qpACQ.css","assets/rendererUtils-TOROeSdl.js"])))=>i.map(i=>d[i]);
import { F as require_react, I as __toESM, M as createLucideIcon, N as motion, O as Play, P as require_jsx_runtime, S as __vitePreload, T as X, _ as findWardrobeItem, a as getActiveKarinCharacter, b as pushAppNotification, c as normalizeCharacterName, d as saveCharacterConfig, g as WARDROBE_COUNTS, i as deleteCustomCharacter, j as ArrowRight, k as LoaderCircle, l as renameKarinCharacter, n as activateKarinCharacter, o as loadAllKarinCharacters, r as createNewCustomCharacterTemplate, t as DEFAULT_UNNAMED_CHARACTER, w as StudioErrorBoundary } from "./index-Lx786udi.js";
import { A as HemisphereLight, K as MeshStandardMaterial, Q as PerspectiveCamera, S as DirectionalLight, St as UserCog, U as Mesh, W as MeshBasicMaterial, c as CharacterAnimator, ct as RingGeometry, g as Color, i as buildStylizedAnimeCharacterWithVrm, k as Group, l as preloadKarinVrmAvatars, m as CircleGeometry, n as disposeObject3D, r as scheduleAfterDraw, t as createStudioRenderer, ut as Scene } from "./rendererUtils-TOROeSdl.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Check = createLucideIcon("check", [["path", {
	d: "M20 6 9 17l-5-5",
	key: "1gmf2c"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Pencil = createLucideIcon("pencil", [["path", {
	d: "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z",
	key: "1a8usu"
}], ["path", {
	d: "m15 5 4 4",
	key: "1mk7zo"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Plus = createLucideIcon("plus", [["path", {
	d: "M5 12h14",
	key: "1ays0h"
}], ["path", {
	d: "M12 5v14",
	key: "s699le"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Sparkles = createLucideIcon("sparkles", [
	["path", {
		d: "M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z",
		key: "1s2grr"
	}],
	["path", {
		d: "M20 2v4",
		key: "1rf3ol"
	}],
	["path", {
		d: "M22 4h-4",
		key: "gwowj6"
	}],
	["circle", {
		cx: "4",
		cy: "20",
		r: "2",
		key: "6kqj1y"
	}]
]);
// src/components/MiniStudioViewport.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function MiniStudioViewport({ character, active = false, interactive = true, className = "" }) {
	const mountRef = import_react.useRef(null);
	const draggingRef = import_react.useRef(false);
	const dragStartXRef = import_react.useRef(0);
	const dragDistRef = import_react.useRef(0);
	const suppressClickRef = import_react.useRef(false);
	const lastXRef = import_react.useRef(0);
	const manualYawRef = import_react.useRef(.18);
	const activeRef = import_react.useRef(active);
	const characterRef = import_react.useRef(character);
	characterRef.current = character;
	const outerRingMatRef = import_react.useRef(null);
	const [isLoading, setIsLoading] = import_react.useState(true);
	const characterFingerprint = JSON.stringify({
		id: character.id,
		genderStyle: character.genderStyle,
		skinColor: character.skinColor,
		eyeColor: character.eyeColor,
		hairColor: character.hairColor,
		outfitPrimaryColor: character.outfitPrimaryColor,
		outfitSecondaryColor: character.outfitSecondaryColor,
		footwearColor: character.footwearColor,
		accentColor: character.accentColor,
		hairStyle: character.hairStyle,
		mouthStyle: character.mouthStyle,
		customModelId: character.customModelId,
		heightScale: character.heightScale,
		bodyBuild: character.bodyBuild,
		wardrobe: character.wardrobe
	});
	import_react.useEffect(() => {
		activeRef.current = active;
		if (outerRingMatRef.current) outerRingMatRef.current.opacity = active ? .85 : .48;
	}, [active]);
	import_react.useEffect(() => {
		const container = mountRef.current;
		if (!container) return;
		preloadKarinVrmAvatars();
		let disposed = false;
		let rafId = 0;
		let timerId = 0;
		const scene = new Scene();
		scene.background = new Color("#071015");
		const width = Math.max(container.clientWidth, 240);
		const height = Math.max(container.clientHeight, 300);
		const camera = new PerspectiveCamera(33, width / height, .1, 40);
		camera.position.set(0, .96, 3.05);
		camera.lookAt(0, .86, 0);
		const studio = createStudioRenderer(container, scene, { maxPixelRatio: 2 });
		const { renderer, isSoftwareGl } = studio;
		renderer.toneMappingExposure = .96;
		scene.add(new HemisphereLight("#faf6f0", "#181412", .88));
		const key = new DirectionalLight("#fff8ee", 1.5);
		key.position.set(2.2, 3.6, 2.8);
		key.castShadow = !isSoftwareGl;
		key.shadow.mapSize.set(512, 512);
		key.shadow.bias = -5e-4;
		scene.add(key);
		const rim = new DirectionalLight("#08eaa0", .54);
		rim.position.set(-2.2, 2.2, -3.6);
		scene.add(rim);
		const fill = new DirectionalLight("#ffede2", .52);
		fill.position.set(-2, 1.2, 2.2);
		scene.add(fill);
		const floorGeo = new CircleGeometry(1.15, 48);
		const floorMat = new MeshStandardMaterial({
			color: "#0b161b",
			roughness: .72,
			metalness: .25
		});
		const floor = new Mesh(floorGeo, floorMat);
		floor.rotation.x = -Math.PI / 2;
		floor.receiveShadow = true;
		scene.add(floor);
		const outerRingGeo = new RingGeometry(.66, .695, 56);
		const outerRingMat = new MeshBasicMaterial({
			color: "#08eaa0",
			transparent: true,
			opacity: activeRef.current ? .85 : .48,
			side: 2
		});
		outerRingMatRef.current = outerRingMat;
		const outerRing = new Mesh(outerRingGeo, outerRingMat);
		outerRing.rotation.x = -Math.PI / 2;
		outerRing.position.y = .003;
		scene.add(outerRing);
		const innerRingGeo = new RingGeometry(.46, .476, 48);
		const innerRingMat = new MeshBasicMaterial({
			color: "#34d399",
			transparent: true,
			opacity: .28,
			side: 2
		});
		const innerRing = new Mesh(innerRingGeo, innerRingMat);
		innerRing.rotation.x = -Math.PI / 2;
		innerRing.position.y = .002;
		scene.add(innerRing);
		const stageGroup = new Group();
		scene.add(stageGroup);
		let asset = null;
		let animator = null;
		setIsLoading(true);
		buildStylizedAnimeCharacterWithVrm(characterRef.current).then((built) => {
			if (disposed) {
				built.clothSim?.dispose();
				disposeObject3D(built.root);
				return;
			}
			asset = built;
			stageGroup.add(built.root);
			if (built.clothWorldGroup) scene.add(built.clothWorldGroup);
			if (built.clothSim) built.clothSim.windStrength = .35;
			const anim = new CharacterAnimator(built);
			anim.setState("idle");
			for (let i = 0; i < 6; i++) anim.update(.016);
			animator = anim;
			requestAnimationFrame(() => {
				requestAnimationFrame(() => {
					if (!disposed) setIsLoading(false);
				});
			});
		}).catch(() => {
			if (!disposed) setIsLoading(false);
		});
		const resizeObserver = new ResizeObserver(() => {
			if (disposed || !container) return;
			const w = Math.max(container.clientWidth, 120);
			const h = Math.max(container.clientHeight, 120);
			camera.aspect = w / h;
			camera.updateProjectionMatrix();
			renderer.setSize(w, h, false);
		});
		resizeObserver.observe(container);
		let lastTime = performance.now();
		const stepFrame = () => {
			if (disposed) return;
			const now = performance.now();
			const dt = Math.min((now - lastTime) * .001, .05);
			lastTime = now;
			if (!draggingRef.current) manualYawRef.current += dt * (activeRef.current ? .28 : .14);
			stageGroup.rotation.y = manualYawRef.current;
			animator?.update(dt);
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
			asset?.clothSim?.dispose();
			if (asset?.clothWorldGroup) scene.remove(asset.clothWorldGroup);
			disposeObject3D(stageGroup);
			floorGeo.dispose();
			floorMat.dispose();
			outerRingMatRef.current = null;
			outerRingGeo.dispose();
			outerRingMat.dispose();
			innerRingGeo.dispose();
			innerRingMat.dispose();
			studio.dispose();
		};
	}, [characterFingerprint]);
	const finishDrag = () => {
		if (dragDistRef.current > 6) suppressClickRef.current = true;
		draggingRef.current = false;
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: `relative h-full w-full overflow-hidden bg-[#071015] ${interactive ? "cursor-grab touch-none active:cursor-grabbing" : ""} ${className}`,
		style: { background: "radial-gradient(circle at 50% 42%, #0e2426 0%, #071015 62%, #04090c 100%)" },
		onClickCapture: (e) => {
			if (suppressClickRef.current) {
				e.stopPropagation();
				e.preventDefault();
				suppressClickRef.current = false;
			}
		},
		onPointerDown: (e) => {
			if (!interactive) return;
			draggingRef.current = true;
			dragStartXRef.current = e.clientX;
			dragDistRef.current = 0;
			suppressClickRef.current = false;
			lastXRef.current = e.clientX;
			try {
				e.currentTarget.setPointerCapture(e.pointerId);
			} catch {}
		},
		onPointerMove: (e) => {
			if (!interactive || !draggingRef.current) return;
			const dx = e.clientX - lastXRef.current;
			lastXRef.current = e.clientX;
			dragDistRef.current = Math.max(dragDistRef.current, Math.abs(e.clientX - dragStartXRef.current));
			manualYawRef.current += dx * .014;
		},
		onPointerUp: finishDrag,
		onPointerCancel: finishDrag,
		onPointerLeave: () => {
			if (!draggingRef.current) return;
			finishDrag();
		},
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
			ref: mountRef,
			className: "absolute inset-0 h-full w-full"
		}), isLoading && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
			role: "status",
			"aria-live": "polite",
			className: "pointer-events-none absolute inset-0 z-10 flex items-center justify-center",
			children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex items-center gap-1.5 rounded-full border border-[#08eaa0]/40 bg-[#050b0e]/95 px-3 py-1 text-[11px] font-bold text-[#08eaa0]",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, {
					className: "h-3.5 w-3.5 animate-spin",
					"aria-hidden": "true"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "تحميل..." })]
			})
		})]
	});
}
// src/components/KarinCharacterSelectPage.tsx
var CharacterStudioEditor = import_react.lazy(() => __vitePreload(() => import("./CharacterStudioEditor-yGKsnXfu.js").then((m) => ({ default: m.CharacterStudioEditor })), __vite__mapDeps([0,1,2,3])));
function CharacterCardFallbackAvatar({ character }) {
	const skin = character.skinColor || "#f2d3c0";
	const hair = character.hairColor || "#1e2430";
	const outfit = character.outfitPrimaryColor || "#16202a";
	const accent = character.accentColor || "#08eaa0";
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "flex h-full w-full flex-col items-center justify-center gap-1 px-2 text-center",
		style: { background: "radial-gradient(circle at 50% 38%, #102a2e 0%, #071015 68%, #04090c 100%)" },
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
			viewBox: "0 0 80 96",
			className: "h-20 w-20 drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]",
			"aria-hidden": "true",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsx("ellipse", {
					cx: "40",
					cy: "86",
					rx: "22",
					ry: "5",
					fill: accent,
					fillOpacity: "0.32"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("path", {
					d: "M22 82 L26 48 Q40 42 54 48 L58 82 Z",
					fill: outfit,
					stroke: accent,
					strokeWidth: "1.5"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
					x: "35",
					y: "36",
					width: "10",
					height: "11",
					rx: "4",
					fill: skin
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
					cx: "40",
					cy: "27",
					r: "14",
					fill: skin
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("path", {
					d: "M24 28 C24 14, 56 14, 56 28 C54 20, 48 18, 40 20 C32 18, 26 20, 24 28 Z",
					fill: hair
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
					cx: "35",
					cy: "28",
					r: "1.8",
					fill: "#182026"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
					cx: "45",
					cy: "28",
					r: "1.8",
					fill: "#182026"
				})
			]
		}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
			className: "text-[10px] font-medium text-white/75",
			children: "اضغط للمعاينة المباشرة"
		})]
	});
}
function KarinCharacterSelectPage({ currentCharacterName, initialOpenEditor = false, onConfirmCharacter, onEnterWorld, onBack }) {
	const [characters, setCharacters] = import_react.useState(() => loadAllKarinCharacters());
	const [activeCharacter, setActiveCharacter] = import_react.useState(() => getActiveKarinCharacter());
	const [selectedCharacter, setSelectedCharacter] = import_react.useState(() => {
		const all = loadAllKarinCharacters();
		return all.find((c) => c.id === getActiveKarinCharacter().id) ?? all.find((c) => c.nameAr === currentCharacterName) ?? all[0];
	});
	const [editorTarget, setEditorTarget] = import_react.useState(() => initialOpenEditor ? getActiveKarinCharacter() : null);
	const [editorInitialTab, setEditorInitialTab] = import_react.useState("character");
	const [statusMessage, setStatusMessage] = import_react.useState(null);
	const [renamingId, setRenamingId] = import_react.useState(null);
	const [renameDraft, setRenameDraft] = import_react.useState("");
	const handleSelectCard = (character) => {
		setSelectedCharacter(character);
		setStatusMessage(null);
	};
	const handleStartRename = (character) => {
		setRenamingId(character.id);
		const current = normalizeCharacterName(character.nameAr);
		setRenameDraft(current === "بدون اسم" ? "" : current);
	};
	const handleCommitRename = (characterId) => {
		const { all, updated } = renameKarinCharacter(characterId, renameDraft);
		setRenamingId(null);
		setRenameDraft("");
		if (!updated) return;
		setCharacters(all);
		if (activeCharacter.id === updated.id) {
			setActiveCharacter(updated);
			onConfirmCharacter(updated);
		}
		if (selectedCharacter.id === updated.id) setSelectedCharacter(updated);
		const msg = `تم تعديل الاسم إلى: ${updated.nameAr}`;
		setStatusMessage(msg);
		pushAppNotification({
			kind: "success",
			titleAr: "تم تعديل الاسم",
			bodyAr: msg,
			titleEn: "Character Renamed",
			bodyEn: `Renamed character to ${updated.nameAr}.`,
			route: "karin_characters"
		});
	};
	const handleCancelRename = () => {
		setRenamingId(null);
		setRenameDraft("");
	};
	const handleConfirm = () => {
		const { all, active } = activateKarinCharacter(selectedCharacter);
		setCharacters(all);
		setActiveCharacter(active);
		setSelectedCharacter(active);
		onConfirmCharacter(active);
		const msg = `تم اختيار واعتماد الشخصية: ${active.nameAr}`;
		setStatusMessage(msg);
		pushAppNotification({
			kind: "success",
			titleAr: "تم اعتماد الشخصية",
			bodyAr: msg,
			titleEn: "Character Activated",
			bodyEn: `${active.nameAr} is now your active character.`,
			route: "karin_characters"
		});
	};
	const handleEnterWorldNow = () => {
		const { all, active } = activateKarinCharacter(selectedCharacter);
		setCharacters(all);
		setActiveCharacter(active);
		onConfirmCharacter(active);
		onEnterWorld(active);
	};
	const handleSaveFromEditor = (saved) => {
		const { all, active } = activateKarinCharacter(saved);
		setCharacters(all);
		setActiveCharacter(active);
		setSelectedCharacter(active);
		onConfirmCharacter(active);
	};
	const handleEnterWorldFromEditor = (saved) => {
		const { all, active } = activateKarinCharacter(saved);
		setCharacters(all);
		setActiveCharacter(active);
		setSelectedCharacter(active);
		onConfirmCharacter(active);
		setEditorTarget(null);
		onEnterWorld(active);
	};
	const handleDeleteFromEditor = (id) => {
		const removed = characters.find((c) => c.id === id);
		const nextList = deleteCustomCharacter(id);
		const nextActive = getActiveKarinCharacter();
		setCharacters(nextList);
		setActiveCharacter(nextActive);
		setSelectedCharacter(nextActive);
		onConfirmCharacter(nextActive);
		setEditorTarget(null);
		const msg = removed ? `تم حذف الشخصية المخصصة: ${removed.nameAr}` : "تم حذف الشخصية المخصصة.";
		setStatusMessage(msg);
		pushAppNotification({
			kind: "warning",
			titleAr: "تم حذف الشخصية",
			bodyAr: msg,
			titleEn: "Character Deleted",
			bodyEn: removed ? `Removed custom character: ${removed.nameAr}` : "Removed custom character.",
			route: "karin_characters"
		});
	};
	if (editorTarget) return /* @__PURE__ */ import_jsx_runtime.jsx(StudioErrorBoundary, {
		fallbackTitle: "تعذّر تحميل استوديو كارين",
		onBack: () => {
			setCharacters(loadAllKarinCharacters());
			setEditorTarget(null);
		},
		children: /* @__PURE__ */ import_jsx_runtime.jsx(import_react.Suspense, {
			fallback: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center bg-[#050b0e] text-xs font-bold text-[#08eaa0]",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, {
					className: "ml-2 h-4 w-4 animate-spin",
					"aria-hidden": "true"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "جارٍ فتح الاستوديو..." })]
			}),
			children: /* @__PURE__ */ import_jsx_runtime.jsx(CharacterStudioEditor, {
				initialCharacter: editorTarget,
				initialTab: editorInitialTab,
				onSaveAndActivate: handleSaveFromEditor,
				onEnterWorldWithCharacter: handleEnterWorldFromEditor,
				onAssetPackInstalled: () => setCharacters(loadAllKarinCharacters()),
				onDeleteCharacter: handleDeleteFromEditor,
				onBack: () => {
					const all = loadAllKarinCharacters();
					setCharacters(all);
					const nextActive = getActiveKarinCharacter();
					setActiveCharacter(nextActive);
					const updatedSelected = all.find((c) => c.id === editorTarget.id) ?? all.find((c) => c.id === nextActive.id) ?? all[0];
					if (updatedSelected) setSelectedCharacter(updatedSelected);
					setEditorTarget(null);
				}
			})
		})
	});
	const liveIds = /* @__PURE__ */ new Set([selectedCharacter.id]);
	for (const c of characters) {
		if (liveIds.size >= 3) break;
		liveIds.add(c.id);
	}
	return /* @__PURE__ */ import_jsx_runtime.jsxs(motion.main, {
		initial: {
			opacity: 0,
			y: 10
		},
		animate: {
			opacity: 1,
			y: 0
		},
		transition: {
			duration: .3,
			ease: [
				.16,
				1,
				.3,
				1
			]
		},
		className: "my-auto flex flex-col gap-2 py-0.5 sm:gap-3 [@media(orientation:landscape)_and_(max-height:520px)]:gap-1.5",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center justify-between gap-2 border-b border-[#08eaa0]/25 pb-2 [@media(orientation:landscape)_and_(max-height:520px)]:pb-1",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-0.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-1.5 text-[10px] font-medium text-[#08eaa0]",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "استوديو كارين" }),
							/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								"aria-hidden": "true",
								children: "·"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "font-display-karins tracking-[0.12em]",
								children: "KARIN STUDIO"
							})
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
						className: "text-sm font-bold text-white sm:text-lg [@media(orientation:landscape)_and_(max-height:520px)]:text-sm",
						children: [
							"شخصيتك المباشرة داخل الاستوديو (",
							WARDROBE_COUNTS.total,
							" قطعة)"
						]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => {
							saveCharacterConfig(selectedCharacter);
							const newTemplate = createNewCustomCharacterTemplate(selectedCharacter);
							const all = saveCharacterConfig(newTemplate);
							const savedNew = all.find((c) => c.id === newTemplate.id) ?? {
								...newTemplate,
								nameAr: normalizeCharacterName(newTemplate.nameAr)
							};
							setCharacters(all);
							setSelectedCharacter(savedNew);
							setEditorInitialTab("character");
							setEditorTarget(newTemplate);
							pushAppNotification({
								kind: "info",
								titleAr: "شخصية جديدة",
								bodyAr: `تم إنشاء «${savedNew.nameAr}» وفتح الاستوديو للتخصيص.`,
								titleEn: "New Character Created",
								bodyEn: `Created ${savedNew.nameAr} and opened Studio.`,
								route: "studio"
							});
						},
						className: "inline-flex items-center gap-1.5 rounded-lg border border-[#08eaa0]/55 bg-[#071a15] px-2.5 py-1 text-xs font-bold text-[#08eaa0] transition-colors hover:border-[#08eaa0] hover:bg-[#0d2a22] whitespace-nowrap shrink-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, {
							className: "h-3.5 w-3.5",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "إنشاء شخصية" })]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: onBack,
						className: "inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#050b0e]/90 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:border-[#08eaa0] hover:text-[#08eaa0] whitespace-nowrap shrink-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, {
							className: "h-3.5 w-3.5 text-[#08eaa0]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "رجوع للعوالم" })]
					})]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("section", {
				"aria-label": "الشخصيات داخل استوديو كارين",
				className: `grid gap-2 sm:gap-3 [@media(orientation:landscape)_and_(max-height:520px)]:gap-1.5 ${characters.length === 1 ? "mx-auto w-full max-w-[220px] grid-cols-1 sm:max-w-[260px]" : characters.length === 2 ? "mx-auto w-full max-w-xl grid-cols-2" : "grid-cols-2 lg:grid-cols-3 [@media(orientation:landscape)_and_(max-height:520px)]:grid-cols-3"}`,
				children: characters.map((character) => {
					const isSelected = selectedCharacter.id === character.id;
					const isSavedActive = activeCharacter.id === character.id;
					const w = character.wardrobe;
					const topName = w ? findWardrobeItem("tops", w.topId)?.nameAr : void 0;
					const shoeName = w ? findWardrobeItem("shoes", w.shoeId)?.nameAr : void 0;
					const hairName = w ? findWardrobeItem("hairstyles", w.hairId)?.nameAr : void 0;
					const mountLive = liveIds.has(character.id);
					const displayName = normalizeCharacterName(character.nameAr);
					const isRenaming = renamingId === character.id;
					return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex min-w-0 flex-col gap-1.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							role: "button",
							tabIndex: 0,
							onClick: () => handleSelectCard(character),
							onKeyDown: (e) => {
								if (e.key === "Enter" || e.key === " ") {
									e.preventDefault();
									handleSelectCard(character);
								}
							},
							"aria-pressed": isSelected,
							className: `group flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-xl border text-right transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08eaa0] ${isSelected ? "border-[#08eaa0] bg-[#050b0e]/95 shadow-[0_0_20px_rgba(8,234,160,0.2)]" : "border-[#253b40] bg-[#050b0e]/88 hover:border-[#08eaa0]/65"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "relative h-32 w-full overflow-hidden border-b border-[#08eaa0]/20 bg-[#071015] sm:h-40 md:h-44 [@media(orientation:landscape)_and_(max-height:520px)]:h-24",
								children: [
									mountLive ? /* @__PURE__ */ import_jsx_runtime.jsx(MiniStudioViewport, {
										character,
										active: isSelected,
										interactive: true
									}) : /* @__PURE__ */ import_jsx_runtime.jsx(CharacterCardFallbackAvatar, { character }),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "pointer-events-none absolute top-1.5 right-2 rounded bg-[#050b0e]/85 px-1.5 py-0.5 text-[10px] font-bold text-[#08eaa0]",
										children: mountLive ? "عرض مباشر" : "معاينة"
									}),
									isSavedActive && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "pointer-events-none absolute top-1.5 left-2 inline-flex items-center gap-1 rounded-md border border-[#08eaa0]/60 bg-[#051a14]/95 px-2 py-0.5 text-xs font-bold text-[#08eaa0]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Check, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "مفعّلة" })]
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-1 flex-col justify-between gap-1 p-2 sm:p-2.5 [@media(orientation:landscape)_and_(max-height:520px)]:p-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-0.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-baseline justify-between gap-1.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
											className: "truncate text-sm font-bold text-white group-hover:text-[#08eaa0] sm:text-base [@media(orientation:landscape)_and_(max-height:520px)]:text-xs",
											children: displayName
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "shrink-0 text-[10px] font-medium text-[#5eb086]",
											children: mountLive ? "اسحب للتدوير" : "ثلاثي الأبعاد"
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "line-clamp-1 text-[11px] text-white/70 [@media(orientation:landscape)_and_(max-height:520px)]:hidden",
										children: [
											topName ? `${topName}` : "ملابس مخصصة",
											hairName ? ` · ${hairName}` : "",
											shoeName ? ` · ${shoeName}` : ""
										]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between border-t border-white/10 pt-1 text-[10px] sm:text-[11px]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "truncate text-white/50",
										children: "فيزياء قماش حية"
									}), isSelected ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "flex shrink-0 items-center gap-1 font-semibold text-[#08eaa0]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Sparkles, {
											className: "h-3 w-3",
											"aria-hidden": "true"
										}), "مُختارة"]
									}) : /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "shrink-0 text-white/45 group-hover:text-white/75",
										children: "اضغط للاختيار"
									})]
								})]
							})]
						}), isRenaming ? /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => {
								e.preventDefault();
								handleCommitRename(character.id);
							},
							className: "flex items-center gap-1 rounded-lg border border-[#08eaa0]/60 bg-[#051014] p-1",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									autoFocus: true,
									value: renameDraft,
									maxLength: 40,
									placeholder: DEFAULT_UNNAMED_CHARACTER,
									onChange: (e) => setRenameDraft(e.target.value),
									onKeyDown: (e) => {
										if (e.key === "Escape") {
											e.preventDefault();
											handleCancelRename();
										}
									},
									"aria-label": "الاسم الجديد للشخصية",
									className: "min-w-0 flex-1 rounded bg-[#0a1a20] px-2 py-1 text-xs text-white placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-[#08eaa0]"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "submit",
									title: "حفظ الاسم",
									"aria-label": "حفظ الاسم",
									className: "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#08eaa0] text-[#04100d] hover:brightness-110",
									children: /* @__PURE__ */ import_jsx_runtime.jsx(Check, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									})
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: handleCancelRename,
									title: "إلغاء",
									"aria-label": "إلغاء",
									className: "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/15 bg-[#0b181d] text-white/75 hover:border-red-400/60 hover:text-red-300",
									children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									})
								})
							]
						}) : /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => handleStartRename(character),
							className: "inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#2c4549] bg-[#071216]/95 px-2.5 py-1.5 text-[11px] font-bold text-[#c8f3e4] transition-colors hover:border-[#08eaa0] hover:bg-[#0b231e] hover:text-[#08eaa0]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Pencil, {
								className: "h-3 w-3",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "تعديل الاسم" })]
						})]
					}, character.id);
				})
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "flex flex-col items-center justify-between gap-2 rounded-xl border border-[#08eaa0]/30 bg-[#050b0e]/92 px-3 py-2 sm:flex-row sm:px-4 [@media(orientation:landscape)_and_(max-height:520px)]:flex-row [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "min-w-0 text-center sm:text-right [@media(orientation:landscape)_and_(max-height:520px)]:text-right",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "truncate text-xs font-medium text-white sm:text-sm",
						children: [
							"الشخصية المحددة:",
							" ",
							/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "font-bold text-[#08eaa0]",
								children: normalizeCharacterName(selectedCharacter.nameAr)
							})
						]
					}), statusMessage ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mt-0.5 truncate text-[11px] font-medium text-[#08eaa0] [@media(orientation:landscape)_and_(max-height:520px)]:hidden",
						children: statusMessage
					}) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mt-0.5 truncate text-[11px] text-white/60 [@media(orientation:landscape)_and_(max-height:520px)]:hidden",
						children: "تغيير الملابس، الأحذية، التسريحات والإكسسوارات مباشرة داخل الاستوديو."
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center justify-center gap-1.5 shrink-0 sm:gap-2",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => {
								setEditorInitialTab("character");
								setEditorTarget({ ...selectedCharacter });
							},
							className: "inline-flex items-center gap-1.5 rounded-lg border border-[#08eaa0]/70 bg-[#08241d] px-2.5 py-1.5 text-xs font-bold text-[#08eaa0] transition-colors hover:bg-[#0d352a] whitespace-nowrap shrink-0 sm:px-3 sm:py-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(UserCog, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "تخصيص في الاستوديو" })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: handleConfirm,
							className: "inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-[#0b161b] px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:border-[#08eaa0] whitespace-nowrap shrink-0 sm:px-3 sm:py-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Check, {
								className: "h-3.5 w-3.5 text-[#08eaa0]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "اختيار الشخصية" })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: handleEnterWorldNow,
							className: "inline-flex items-center gap-1.5 rounded-lg bg-[#08eaa0] px-3 py-1.5 text-xs font-extrabold text-[#04100d] shadow-[0_0_16px_rgba(8,234,160,0.3)] transition-transform hover:scale-[1.02] active:scale-[0.99] whitespace-nowrap shrink-0 sm:px-4 sm:py-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Play, {
								className: "h-3.5 w-3.5 fill-current",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "تجربة الشخصية" })]
						})
					]
				})]
			})
		]
	});
}
export { KarinCharacterSelectPage, Check as t };
