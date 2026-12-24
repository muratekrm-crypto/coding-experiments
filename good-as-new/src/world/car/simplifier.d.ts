/** What three brings along without types. */
declare module 'three/addons/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: {
    readonly supported: boolean;
    readonly ready: Promise<void>;
    simplifyWithAttributes(
      indices: Uint32Array, positions: Float32Array, positionStride: number, attributes: Float32Array, attributeStride: number,
      weights: number[], lock: Uint8Array | null, targetIndexCount: number, targetError: number, flags?: ('LockBorder' | 'Sparse' | 'ErrorAbsolute' | 'Prune')[],
    ): [Uint32Array, number];
  };
}
