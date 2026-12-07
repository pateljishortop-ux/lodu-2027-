import * as THREE from 'three';

export interface DeviceGraphicsProfile {
  isSoftwareGl: boolean;
  coarse: boolean;
  lowPowerMobile: boolean;
  pixelRatio: number;
  shadowMapSize: number;
}

export function detectSoftwareGlSafe(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl =
      (probe.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probe.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function getDeviceGraphicsProfile(): DeviceGraphicsProfile {
  const isSoftwareGl = detectSoftwareGlSafe();
  const coarse =
    typeof window !== 'undefined' &&
    !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches);
  const cores =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : 8;
  const lowPowerMobile = coarse && cores <= 4;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const pixelRatio = isSoftwareGl
    ? 1
    : Math.min(dpr, lowPowerMobile ? 1.25 : coarse ? 1.5 : 2);
  const shadowMapSize = lowPowerMobile ? 512 : coarse ? 1024 : 2048;

  return {
    isSoftwareGl,
    coarse,
    lowPowerMobile,
    pixelRatio,
    shadowMapSize,
  };
}

export function createCompatibleWebGLRenderer(
  profile: DeviceGraphicsProfile,
): THREE.WebGLRenderer {
  try {
    return new THREE.WebGLRenderer({
      antialias: !profile.isSoftwareGl && !profile.lowPowerMobile,
      powerPreference: profile.coarse ? 'default' : 'high-performance',
    });
  } catch {
    // Fallback for restricted / older mobile or integrated desktop GPUs
    return new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    });
  }
}
