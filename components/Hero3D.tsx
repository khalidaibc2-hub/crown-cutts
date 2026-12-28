"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export default function Hero3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return; /* gradient fallback stays */
    }

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, window.innerWidth < 640 ? 1.5 : 1.85)
    );
    if (THREE.ACESFilmicToneMapping !== undefined) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
    }
    renderer.domElement.style.cssText =
      "position:absolute;inset:0;width:100%;height:100%;display:block;";
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 14);

    const key = new THREE.DirectionalLight(0xffe9b0, 2.6);
    key.position.set(5, 6, 8);
    scene.add(key);

    const rim = new THREE.PointLight(0xd4af37, 60, 40);
    rim.position.set(-7, -3, 4);
    scene.add(rim);

    scene.add(new THREE.AmbientLight(0x8a7648, 1.6));

    const gold = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.9,
      roughness: 0.22,
      emissive: 0x4a3608,
      transparent: true,
      opacity: 0.72,
    });
    const goldSoft = new THREE.MeshStandardMaterial({
      color: 0xb8912f,
      metalness: 0.9,
      roughness: 0.38,
      emissive: 0x3a2a06,
      transparent: true,
      opacity: 0.62,
    });

    const ringSpecs = [
      { r: 3.4, tube: 0.07, x: 3.6, y: 1.6, z: -2, mat: gold },
      { r: 2.3, tube: 0.05, x: 4.6, y: -1.8, z: -0.5, mat: goldSoft },
      { r: 1.5, tube: 0.045, x: -4.8, y: 2.4, z: -1, mat: gold },
      { r: 2.8, tube: 0.04, x: -5.4, y: -2.2, z: -3, mat: goldSoft },
      { r: 0.9, tube: 0.04, x: 0.4, y: 3.4, z: -1.5, mat: gold },
    ];

    const rings: THREE.Mesh[] = [];
    ringSpecs.forEach((s) => {
      const geo = new THREE.TorusGeometry(s.r, s.tube, 24, 140);
      const mesh = new THREE.Mesh(geo, s.mat);
      mesh.position.set(s.x, s.y, s.z);
      mesh.rotation.set(
        Math.random() * 1.2,
        Math.random() * 1.2,
        Math.random() * 0.6
      );
      scene.add(mesh);
      rings.push(mesh);
    });

    /* Ambient gold particles with a soft round sprite. */
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const g = sprite.getContext("2d");
    if (g) {
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, "rgba(255,230,160,1)");
      grad.addColorStop(0.4, "rgba(212,175,55,0.55)");
      grad.addColorStop(1, "rgba(212,175,55,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
    }

    const spriteTexture = new THREE.CanvasTexture(sprite);
    const count = window.innerWidth < 640 ? 240 : 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 26;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 15;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 8 - 2;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.16,
      map: spriteTexture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.85,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    let targetX = 0;
    let targetY = 0;
    const onPointerMove = (e: PointerEvent) => {
      targetX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    if (!reduced) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }

    const resize = () => {
      if (!mount) return;
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.position.z = w < 640 ? 19 : 14;
      camera.updateProjectionMatrix();
    };
    resize();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(resize);
      ro.observe(mount);
    } else {
      window.addEventListener("resize", resize);
    }

    const clock = new THREE.Clock();
    let rafId = 0;

    const renderFrame = () => {
      const t = clock.getElapsedTime();
      rings.forEach((ring, idx) => {
        ring.rotation.x += 0.0016 + idx * 0.0004;
        ring.rotation.y += 0.0022 - idx * 0.0003;
        ring.position.y += Math.sin(t * 0.7 + idx * 1.7) * 0.0018;
      });
      particles.rotation.y = t * 0.016;
      camera.position.x += (targetX * 1.4 - camera.position.x) * 0.045;
      camera.position.y += (-targetY * 0.9 - camera.position.y) * 0.045;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };

    if (reduced) {
      renderFrame();
    } else {
      const loop = () => {
        rafId = requestAnimationFrame(loop);
        renderFrame();
      };
      loop();
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (!reduced) {
        window.removeEventListener("pointermove", onPointerMove);
      }
      if (ro) ro.disconnect();
      else window.removeEventListener("resize", resize);

      rings.forEach((r) => r.geometry.dispose());
      gold.dispose();
      goldSoft.dispose();
      pGeo.dispose();
      pMat.dispose();
      spriteTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} id="hero3d" className="hero-fallback" aria-hidden="true" />;
}
