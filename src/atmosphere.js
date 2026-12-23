// 공기: 위에서 내려오는 빛기둥과 그 안을 떠다니는 먼지
import * as THREE from 'three';

const TOP = 5.2; // 빛이 시작되는 높이 (화면 밖)
const TOP_RADIUS = 0.2;
const FLOOR_RADIUS = 1.3;
const BEAM_STRENGTH = 0.1;

/** 가운데가 진하고 가장자리로 사라지는 빛기둥 */
function createBeam() {
  const geometry = new THREE.CylinderGeometry(TOP_RADIUS, FLOOR_RADIUS, TOP, 64, 1, true);
  geometry.translate(0, TOP / 2, 0);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide, // 뒷면만 그려 물체가 빛기둥 안에 있는 것처럼 보이게 한다
    blending: THREE.AdditiveBlending,
    uniforms: { color: { value: new THREE.Color(0xc4d4f2) }, strength: { value: BEAM_STRENGTH } },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vToCamera;
      varying float vHeight;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalMatrix * normal;
        vToCamera = -view.xyz;
        vHeight = position.y / ${TOP.toFixed(1)};
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float strength;
      varying vec3 vNormalView;
      varying vec3 vToCamera;
      varying float vHeight;
      void main() {
        float facing = abs(dot(normalize(vNormalView), normalize(vToCamera)));
        float body = pow(facing, 2.6);
        float fall = mix(0.18, 1.0, smoothstep(0.0, 0.9, vHeight)) * smoothstep(0.0, 0.1, vHeight);
        gl_FragColor = vec4(color, body * fall * strength);
      }
    `,
  });
  const beam = new THREE.Mesh(geometry, material);
  beam.renderOrder = 1;
  return beam;
}

/** 빛기둥 안에서 천천히 떠오르며 반짝이는 먼지 */
function createDust(count) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.sqrt(Math.random()) * 1.1;
    positions.set([Math.cos(angle) * radius, Math.random() * 3, Math.sin(angle) * radius], i * 3);
    seeds[i] = Math.random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, viewHeight: { value: 800 }, level: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float seed;
      uniform float time;
      uniform float viewHeight;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + time * (0.02 + 0.03 * seed), 3.0);
        p.x += sin(time * 0.23 + seed * 40.0) * 0.12;
        p.z += cos(time * 0.19 + seed * 70.0) * 0.12;
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = viewHeight * mix(0.007, 0.018, seed * seed) / -view.z * 1.9;
        float twinkle = 0.55 + 0.45 * sin(time * (0.5 + seed) + seed * 90.0);
        vAlpha = twinkle * smoothstep(0.0, 0.3, p.y) * smoothstep(3.0, 2.4, p.y);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float level;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(1.0, 0.95, 0.86, vAlpha * level * 0.32 * smoothstep(1.0, 0.0, d));
      }
    `,
  });
  const dust = new THREE.Points(geometry, material);
  dust.renderOrder = 2;
  dust.frustumCulled = false;
  const size = new THREE.Vector2();
  dust.onBeforeRender = (renderer) => {
    material.uniforms.viewHeight.value = renderer.getDrawingBufferSize(size).y;
  };
  return dust;
}

/** @param {number} dustCount 먼지 개수 */
export function createAtmosphere(dustCount) {
  const beam = createBeam();
  const dust = createDust(dustCount);
  const group = new THREE.Group();
  group.add(beam, dust);

  return {
    group,
    update(dt) {
      dust.material.uniforms.time.value += dt;
    },
    setColor(color) {
      beam.material.uniforms.color.value.copy(color);
    },
    /** @param {number} level 빛기둥과 먼지의 밝기 (0~1) */
    setLevel(level) {
      beam.material.uniforms.strength.value = BEAM_STRENGTH * level;
      dust.material.uniforms.level.value = level;
    },
    dispose() {
      for (const item of [beam, dust]) {
        item.geometry.dispose();
        item.material.dispose();
      }
    },
  };
}
