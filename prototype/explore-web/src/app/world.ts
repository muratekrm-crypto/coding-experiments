// World-data provider selection. Each provider's licence terms are recorded in
// docs/DATA_SOURCES.md; attribution is rendered by Cesium's credit display and must
// never be hidden.
import * as Cesium from "cesium";

export type WorldProvider = "google-photorealistic-3d" | "cesium-ion-terrain-osm-buildings" | "osm-raster-ellipsoid";

export interface World {
  provider: WorldProvider;
  tileset?: Cesium.Cesium3DTileset;
}

export async function loadWorld(viewer: Cesium.Viewer): Promise<World> {
  const googleKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const ionToken = import.meta.env.VITE_CESIUM_ION_TOKEN as string | undefined;
  const scene = viewer.scene;

  if (googleKey) {
    try {
      // DS-010: streamed live, never cached to disk, attribution on screen.
      const tileset = await Cesium.createGooglePhotorealistic3DTileset({ key: googleKey });
      tuneTileset(tileset);
      scene.primitives.add(tileset);
      scene.globe.show = false; // The 3D Tiles mesh replaces the globe surface.
      return { provider: "google-photorealistic-3d", tileset };
    } catch (err) {
      console.warn("Google Photorealistic 3D Tiles unavailable, falling back:", err);
    }
  }

  if (ionToken) {
    try {
      Cesium.Ion.defaultAccessToken = ionToken;
      scene.setTerrain(Cesium.Terrain.fromWorldTerrain()); // DS-011
      const tileset = await Cesium.createOsmBuildingsAsync(); // DS-012
      tuneTileset(tileset);
      scene.primitives.add(tileset);
      return { provider: "cesium-ion-terrain-osm-buildings", tileset };
    } catch (err) {
      console.warn("Cesium ion unavailable, falling back:", err);
    }
  }

  // DS-013: key-less development fallback. Flat WGS84 ellipsoid, no terrain, no buildings.
  viewer.imageryLayers.removeAll();
  viewer.imageryLayers.addImageryProvider(
    new Cesium.OpenStreetMapImageryProvider({ url: "https://tile.openstreetmap.org/" }),
  );
  return { provider: "osm-raster-ellipsoid" };
}

function tuneTileset(tileset: Cesium.Cesium3DTileset): void {
  // Streaming tuned for fast low-level flight: prioritise the view centre and thin out
  // distant detail. These are spike starting values, to be profiled (P0-SPK-02).
  tileset.maximumScreenSpaceError = 16;
  tileset.dynamicScreenSpaceError = true;
  tileset.foveatedScreenSpaceError = true;
  tileset.preloadFlightDestinations = true;
  tileset.cacheBytes = 1024 * 1024 * 1024;
}
