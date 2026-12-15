import { useEffect, useRef, useState } from "react";
import useMainStore from "../store/MainStore.jsx";
import useLayersStore from "../store/LayerStore.jsx";
import getWebglVectorLayers from "../action/getWebglVectorLayers.js";
import getVectorLayers from "../action/getVectorLayers.js";
import getWebGlLayers from "../action/getWebglLayers.js";
import getImageLayer from "../action/getImageLayer.js";
import getAvailableLulcYears from "../action/getAvailableLulcYears.js";
import getMaskedSiteSuitabilityLayer from "../action/getMaskedSiteSuitabilityLayer.js";
import toast from "react-hot-toast";
import SquircleLoader from "./SquircleLoader.jsx";

//* OpenLayers imports
import "ol/ol.css";
import { easeOut } from "ol/easing";
import XYZ from "ol/source/XYZ";
import TileLayer from "ol/layer/Tile";
import Control from "ol/control/Control.js";
import { defaults as defaultControls } from "ol/control/defaults.js";
import { Map, View, Feature, Geolocation } from "ol";
import { Stroke, Fill, Style, Icon, Text, Circle as CircleStyle } from "ol/style.js";
import VectorLayer from "ol/layer/Vector.js";
import Point from "ol/geom/Point.js";
import LineString from "ol/geom/LineString.js";
import CircleGeom from "ol/geom/Circle.js";
import WebGLVectorLayer from "ol/layer/WebGLVector.js";
import VectorSource from "ol/source/Vector.js";

import settlementIcon from "../assets/settlement_icon.svg";
import LargeWaterBody from "../assets/waterbodiesScreenIcon.svg";
import CroppingIcon from "../assets/crop_icon.svg"
import RechargeIcon from "../assets/recharge_icon.svg";
import IrrigationIcon from "../assets/irrigation_icon.svg";
import iconsDetails from "../assets/icons.json";
import mapMarker from "../assets/map_marker.svg";
import farm_pond_proposed from "../assets/farm_pond_proposed.svg";
import land_leveling_proposed from "../assets/land_leveling_proposed.svg";
import well_mrker from "../assets/well_icon.svg";
import livelihoodIcon from "../assets/livelihood_proposed.svg";
import fisheriesIcon from "../assets/Fisheries.svg";
import plantationsIcon from "../assets/Plantation.svg";
import agrohorticultureTreeIcon from "../assets/agrohorticulture_tree.svg";
import RechargeIconMaintenance from "../assets/recharge_icon_maintenance.svg";
import IrrigationIconMaintenance from "../assets/irrigation_icon_maintenance.svg";
import { getStreamOrderSld } from "../assets/streamOrderColors.js";
import { getForestRestorationSld } from "../assets/forestRestorationColors.js";

const WATER_STRUCTURE_MAPPING = {
  GROUNDWATER: [
    "check dam",
    "percolation tank",
    "earthern gully plugs",
    "drainage/soakage channels",
    "recharge pits",
    "sokage pits", // should be "soakage pits"
    "trench cum bund network",
    "continuous contour trenches (cct)",
    "staggered contour trenches(sct)",
    "water absorption trenches(wat)",
    "rock fill dam",
    "loose boulder structure",
    "stone bunding",
    "diversion drains",
    "contour bunds/graded bunds",
    "bunding:contour bunds/ graded bunds",
    "5% model structure",
    "30-40 model structure",
  ],

  SURFACE_WATERBODIES: [
    "farm pond",
    "canal",
    "check dam",
    "percolation tank",
    "large water bodies",
    "large water body",
    "irrigation channel",
    "rock fill dam",
    "loose boulder structure",
    "community pond",
  ],

  AGRICULTURE: ["farm pond", "canal", "farm bund", "community pond", "well"],
};

// Annual Water Balance (mws_layers:deltaG_well_depth_*) styling — matches
// core-stack-org/landscape-explorer GeoLibre MWS_BINS (6-class rdbu diverging palette, mm).
const ANNUAL_WATER_BALANCE_YEAR_KEY = /^\d{4}_\d{4}$/;

const MWS_DELTA_G_BINS = [
  { max: -50, color: "rgba(178, 24, 43, 0.65)" },   // #b2182b  Less than -50 mm
  { max: -15, color: "rgba(227, 115, 87, 0.65)" },  // #e37357  -50 to -15 mm
  { max: 0, color: "rgba(244, 203, 187, 0.65)" },   // #f4cbbb  -15 to 0 mm
  { max: 15, color: "rgba(189, 216, 231, 0.65)" },  // #bdd8e7  0 to 15 mm
  { max: 50, color: "rgba(89, 156, 200, 0.65)" },   // #599cc8  15 to 50 mm
  { max: Infinity, color: "rgba(33, 102, 172, 0.65)" }, // #2166ac  More than 50 mm
];

function parseDeltaGValue(raw) {
  if (raw == null) return null;
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  const num = Number(parsed?.DeltaG);
  return Number.isFinite(num) ? num : null;
}

function getFeatureDeltaG(properties, selectedYear) {
  if (!properties) return null;
  if (selectedYear && ANNUAL_WATER_BALANCE_YEAR_KEY.test(selectedYear)) {
    return parseDeltaGValue(properties[selectedYear]);
  }
  const values = Object.entries(properties)
    .filter(([key]) => ANNUAL_WATER_BALANCE_YEAR_KEY.test(key))
    .map(([, val]) => parseDeltaGValue(val))
    .filter((v) => v !== null);
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function getDeltaGFillColor(deltaG) {
  if (deltaG === null) return "rgba(200, 200, 200, 0.25)";
  const bin = MWS_DELTA_G_BINS.find((b) => deltaG < b.max);
  return bin ? bin.color : MWS_DELTA_G_BINS[MWS_DELTA_G_BINS.length - 1].color;
}

function createGroundwaterMwsStyle(selectedYear, clickedMwsId = null) {
  return function (feature) {
    const status = feature.values_;
    if (clickedMwsId != null && status?.uid === clickedMwsId) {
      return new Style({
        stroke: new Stroke({
          color: "#1AA7EC",
          width: 2,
        }),
        fill: new Fill({
          color: "rgba(255, 0, 0, 0.0)",
        }),
      });
    }

    const deltaG = getFeatureDeltaG(status, selectedYear);
    return new Style({
      stroke: new Stroke({
        color: "#1AA7EC",
        width: 1,
      }),
      fill: new Fill({
        color: getDeltaGFillColor(deltaG),
      }),
    });
  };
}

function getWaterStructureStyle(feature) {
  const status = feature.values_;
  const wbsType = status.wbs_type?.toLowerCase() || "";

  if (status.need_maint === "Yes") {
    try {
      if (wbsType === "trench cum bund network") {
        return new Style({
          image: new Icon({
            src: iconsDetails.WB_Icons_Maintenance[status.wbs_type],
            scale: 0.6,
          }),
          text: new Text({
            text: status.wbs_type,
            font: "14px sans-serif",
            textAlign: "center",
            fill: new Fill({ color: "#111" }),
            stroke: new Stroke({ color: "#fff", width: 3 }),
            overflow: true,
            offsetY: 20,
          }),
        });
      } else {
        return new Style({
          image: new Icon({
            src: iconsDetails.WB_Icons_Maintenance[status.wbs_type],
          }),
          text: new Text({
            text: status.wbs_type,
            font: "14px sans-serif",
            textAlign: "center",
            fill: new Fill({ color: "#111" }),
            stroke: new Stroke({ color: "#fff", width: 3 }),
            overflow: true,
            offsetY: 20,
          }),
        });
      }
    } catch (err) {
      console.log("Maintenance icon not found for:", status.wbs_type);
    }
  }

  if (status.wbs_type in iconsDetails.WB_Icons) {
    return new Style({
      image: new Icon({
        src: iconsDetails.WB_Icons[status.wbs_type],
      }),
      text: new Text({
        text: status.wbs_type,
        font: "14px sans-serif",
        textAlign: "center",
        fill: new Fill({ color: "#111" }),
        stroke: new Stroke({ color: "#fff", width: 3 }),
        overflow: true,
        offsetY: 20,
      }),
    });
  }

  return new Style({
    image: new Icon({ src: LargeWaterBody }),
  });
}

function shouldShowWaterStructure(wbsType, screen) {
  const normalizedType = wbsType?.toLowerCase() || "";

  switch (screen) {
    case "Groundwater":
      return WATER_STRUCTURE_MAPPING.GROUNDWATER.includes(normalizedType);
    case "SurfaceWater":
      return WATER_STRUCTURE_MAPPING.SURFACE_WATERBODIES.includes(
        normalizedType,
      );
    case "Agriculture":
      return WATER_STRUCTURE_MAPPING.AGRICULTURE.includes(normalizedType);
    default:
      return true; // Show all on homepage/default
  }
}

function getCoordKey(feature) {
  const coords = feature.getGeometry()?.getCoordinates();
  return coords ? `${coords[0]},${coords[1]}` : null;
}

const SELECTION_RINGS = [
  new Style({
    image: new CircleStyle({
      radius: 22,
      fill: new Fill({ color: "rgba(180, 180, 180, 0.35)" }),
      stroke: new Stroke({ color: "#9E9E9E", width: 2 }),
    }),
  }),
  new Style({
    image: new CircleStyle({
      radius: 15,
      fill: new Fill({ color: "rgba(255, 255, 255, 0.5)" }),
      stroke: new Stroke({ color: "#ffffff", width: 2.5 }),
    }),
  }),
];

function withSelection(feature, selectedKey, baseStyle) {
  if (!selectedKey || getCoordKey(feature) !== selectedKey) return baseStyle;
  const base = Array.isArray(baseStyle) ? baseStyle : [baseStyle];
  return [...SELECTION_RINGS, ...base];
}

const MapComponent = () => {
  const mapElement = useRef(null);
  const mapRef = useRef(null);
  const viewRef = useRef(null);
  const baseLayerRef = useRef(null);
  const AdminLayerRef = useRef(null);
  const MapMarkerRef = useRef(null);
  const NregaWorkLayerRef = useRef(null);
  const ClartLayerRef = useRef(null);
  const TerrainLayerRef = useRef(null);
  const DrainageLineLayerRef = useRef(null);
  const CatchmentAreaLayerRef = useRef(null);
  const WaterbodiesLayerRef = useRef(null);
  const PositionFeatureRef = useRef(null);
  const AccuracyFeatureRef = useRef(null);
  const TrailFeatureRef = useRef(null);
  const GeolocationRef = useRef(null);
  const GpsLayerRef = useRef(null);
  const GpsPollIntervalRef = useRef(null);
  const GpsWatchIdRef = useRef(null);
  const GpsTrailCoordsRef = useRef([]);

  const selectedFeatureKeyRef = useRef(null);
  const selectedLayerRef = useRef(null);
  const showOnlySelectedSettlementRef = useRef(false);

  const [isLoading, setIsLoading] = useState(false);

  const MainStore = useMainStore((state) => state);
  const LayersStore = useLayersStore((state) => state);

  const blockName = useMainStore((state) => state.blockName);
  const districtName = useMainStore((state) => state.districtName);
  const currentPlan = useMainStore((state) => state.currentPlan);
  const setFeatureStat = useMainStore((state) => state.setFeatureStat);
  const setMarkerPlaced = useMainStore((state) => state.setMarkerPlaced);
  const setSelectedResource = useMainStore(
    (state) => state.setSelectedResource,
  );
  const setMarkerCoords = useMainStore((state) => state.setMarkerCoords);
  const setAllNregaYears = useMainStore((state) => state.setAllNregaYears);

  //? Screens
  const currentScreen = useMainStore((state) => state.currentScreen);
  const currentStep = useMainStore((state) => state.currentStep);

  //?                    Settlement       Well         Waterbody     (step 3: no layer)
  let assetsLayerRefs = [
    useRef(null),
    useRef(null),
    useRef(null),
    useRef(null),
  ];

  //?                  deltag WellDepth   drainage    fortnight       Works       Stream Order  Natural Depression
  let groundwaterRefs = [
    useRef(null),
    useRef(null),
    useRef(null),
    useRef(null),
    useRef(null),
    useRef(null),
  ];

  // Dynamically keyed map of yearKey (e.g. "25_26") -> WebGLTileLayer
  const lulcLayersMapRef = useRef({});
  const lulcYearsBlockKeyRef = useRef(null);
  const clickedGwMwsIdRef = useRef(null);

  //?                   Cropping       Drought        Works
  let AgriLayersRefs = [useRef(null), useRef(null), useRef(null)];

  const latestLulcRequestRef = useRef(0);

  let LivelihoodRefs = [useRef(null)];

  //?                   Site Suitability Raster, Terrain Mask Layer
  let AgrohorticulureRefs = [useRef(null), useRef(null)];
  let AgrohorticulureWorksRef = useRef(null);

  //?                   Overall Tree Health Raster
  let ForestRestorationRefs = [useRef(null)];

  const isValidCoordinate = (coords) =>
    Array.isArray(coords) &&
    coords.length === 2 &&
    Number.isFinite(coords[0]) &&
    Number.isFinite(coords[1]);

  const fetchLocationFromFlutter = async () => {
    try {
      if (window.flutter_inappwebview?.callHandler) {
        const locationData = await window.flutter_inappwebview.callHandler(
          "GetCurrentLocation",
        );
        const longitude = Number(locationData?.longitude);
        const latitude = Number(locationData?.latitude);

        if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
          return {
            coords: [longitude, latitude],
            accuracy: Number(locationData.accuracy) || null,
          };
        }

        if (locationData?.error) {
          console.warn("Flutter app returned error:", locationData.error);
        }
      }
    } catch (err) {
      console.warn("Flutter location handler unavailable:", err);
    }

    try {
      const response = await fetch(`http://localhost:3000/api/v1/location`, {
        cache: "no-store",
      });

      if (!response.ok) {
        console.error(`Failed to fetch from Flutter: ${response.status}`);
        return null;
      }

      const locationData = await response.json();
      const longitude = Number(locationData?.longitude);
      const latitude = Number(locationData?.latitude);

      if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
        return {
          coords: [longitude, latitude],
          accuracy: Number(locationData.accuracy) || null,
        };
      }

      if (locationData?.error) {
        console.warn("Flutter app returned error:", locationData.error);
      }
    } catch (err) {
      console.warn("Flutter location endpoint unavailable:", err);
    }

    return null;
  };

  const fetchLocationFromBrowser = () =>
    new Promise((resolve) => {
      if (!navigator.geolocation?.getCurrentPosition) {
        resolve(null);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            coords: [position.coords.longitude, position.coords.latitude],
            accuracy: position.coords.accuracy,
          });
        },
        (geoError) => {
          console.warn("Browser geolocation getCurrentPosition error:", geoError);
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        },
      );
    });

  const updateLiveGpsPosition = (coords, accuracy = null, shouldCenter = false) => {
    if (!mapRef.current || !PositionFeatureRef.current || !isValidCoordinate(coords)) {
      return;
    }

    MainStore.setGpsLocation(coords);
    PositionFeatureRef.current.setGeometry(new Point(coords));

    if (AccuracyFeatureRef.current && Number.isFinite(accuracy) && accuracy > 0) {
      AccuracyFeatureRef.current.setGeometry(
        new CircleGeom(coords, accuracy / 111320),
      );
    }

    const lastCoord =
      GpsTrailCoordsRef.current[GpsTrailCoordsRef.current.length - 1];
    const movedEnough =
      !lastCoord ||
      Math.abs(lastCoord[0] - coords[0]) > 0.000005 ||
      Math.abs(lastCoord[1] - coords[1]) > 0.000005;

    if (movedEnough) {
      GpsTrailCoordsRef.current = [...GpsTrailCoordsRef.current, coords].slice(-300);
      TrailFeatureRef.current?.setGeometry(
        new LineString(GpsTrailCoordsRef.current),
      );
    }

    if (shouldCenter) {
      const view = mapRef.current.getView();
      view.animate(
        {
          center: coords,
          duration: 800,
          easing: easeOut,
        },
        {
          zoom: 17,
          duration: 1000,
          easing: easeOut,
        },
      );
    }
  };

  const stopLiveGpsTracking = () => {
    if (GpsPollIntervalRef.current) {
      clearInterval(GpsPollIntervalRef.current);
      GpsPollIntervalRef.current = null;
    }

    if (GpsWatchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(GpsWatchIdRef.current);
      GpsWatchIdRef.current = null;
    }
  };

  const initializeMap = async () => {
    const baseLayer = new TileLayer({
      source: new XYZ({
        url: `https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}`,
        maxZoom: 30,
        transition: 500,
      }),
      preload: 4,
    });

    baseLayerRef.current = baseLayer;

    class GoogleLogoControl extends Control {
      constructor() {
        const element = document.createElement("div");
        element.style.pointerEvents = "none";
        element.style.position = "absolute";
        element.style.bottom = "5px";
        element.style.left = "5px";
        element.style.background = "#f2f2f27f";
        element.style.fontSize = "10px";
        element.style.padding = "5px";
        element.innerHTML = "&copy; Google Satellite Hybrid contributors";
        super({ element });
      }
    }

    const view = new View({
      center: [78.9, 23.6],
      zoom: 5,
      projection: "EPSG:4326",
      constrainResolution: true,
      smoothExtentConstraint: true,
      smoothResolutionConstraint: true,
    });

    viewRef.current = view;

    const map = new Map({
      target: mapElement.current,
      layers: [baseLayer],
      controls: defaultControls().extend([new GoogleLogoControl()]),
      view,
      loadTilesWhileAnimating: true,
      loadTilesWhileInteracting: true,
    });

    let tempCoords = null;

    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          tempCoords = [coords.longitude, coords.latitude];
          MainStore.setGpsLocation(tempCoords);
        },
        (err) => console.error("Geo error:", err),
      );

      if (tempCoords === null) {
        throw new Error("User Location missing");
      }
    } catch (e) {
      // Setup geolocation
      const geolocation = new Geolocation({
        trackingOptions: {
          enableHighAccuracy: true,
        },
        projection: view.getProjection(),
      });

      GeolocationRef.current = geolocation;

      GeolocationRef.current.on("change:position", function () {
        const coordinates = GeolocationRef.current.getPosition();
        if (coordinates) {
          MainStore.setGpsLocation(coordinates);
        }
      });

      GeolocationRef.current.setTracking(true);
    }

    mapRef.current = map;
  };

  const fetchBoundaryAndZoom = async (district, block) => {
    setIsLoading(true);
    try {
      const boundaryLayer = await getWebglVectorLayers(
        "panchayat_boundaries",
        `${district}_${block}`,
        true,
        true,
      );

      const nregaWorksLayer = await getWebGlLayers(
        "nrega_assets",
        `${district}_${block}`,
        setAllNregaYears,
        MainStore.nregaStyle,
      );

      boundaryLayer.setOpacity(0);
      nregaWorksLayer.setOpacity(0);

      mapRef.current.addLayer(boundaryLayer);
      mapRef.current.addLayer(nregaWorksLayer);

      AdminLayerRef.current = boundaryLayer;
      NregaWorkLayerRef.current = nregaWorksLayer;

      const vectorSource = boundaryLayer.getSource();

      await new Promise((resolve, reject) => {
        const checkFeatures = () => {
          if (vectorSource.getFeatures().length > 0) {
            resolve();
          } else {
            vectorSource.once("featuresloadend", () => {
              vectorSource.getFeatures().length > 0
                ? resolve()
                : reject(new Error("No features loaded"));
            });
            setTimeout(() => {
              vectorSource.getFeatures().length > 0
                ? resolve()
                : reject(new Error("Timeout loading features"));
            }, 4000);
          }
        };
        checkFeatures();
      });

      const extent = vectorSource.getExtent();
      const view = mapRef.current.getView();

      view.cancelAnimations();
      view.animate(
        {
          zoom: Math.max(view.getZoom() - 0.5, 5),
          duration: 750,
        },
        () => {
          view.fit(extent, {
            padding: [50, 50, 50, 50],
            duration: 1000,
            maxZoom: 15,
            easing: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
            callback: () => {
              let opacity = 0;
              const interval = setInterval(() => {
                opacity += 0.1;
                boundaryLayer.setOpacity(opacity);
                nregaWorksLayer.setOpacity(opacity);
                if (opacity >= 1) {
                  clearInterval(interval);
                  setIsLoading(false);
                }
              }, 50);
              view.animate({
                zoom: 13,
                duration: 600,
                easing: easeOut,
              });
            },
          });
        },
      );

      mapRef.current.on("click", async (e) => {
        MainStore.setIsMetadata(false);
        MainStore.setIsWaterBody(false);
        MainStore.setIsGroundWater(false);
        MainStore.setIsAgriculture(false);

        const NregaFeature = mapRef.current.forEachFeatureAtPixel(
          e.pixel,
          (feature, layer) => {
            if (layer === NregaWorkLayerRef.current) {
              return feature;
            }
          },
        );

        const deltaGFeature = mapRef.current.forEachFeatureAtPixel(
          e.pixel,
          (feature, layer) => {
            if (layer === groundwaterRefs[0].current) {
              return feature;
            }
          },
        );

        const waterBodyFeature = mapRef.current.forEachFeatureAtPixel(
          e.pixel,
          (feature, layer) => {
            if (layer === WaterbodiesLayerRef.current) {
              return feature;
            }
          },
        );

        const fortnightFeature = mapRef.current.forEachFeatureAtPixel(
          e.pixel,
          (feature, layer) => {
            if (layer === groundwaterRefs[2].current) {
              return feature;
            }
          },
        );

        const croppingFeature = mapRef.current.forEachFeatureAtPixel(
          e.pixel,
          (feature, layer) => {
            if (layer === AgriLayersRefs[0].current) {
              return feature;
            }
          },
        );

        if (NregaFeature) {
          MainStore.setIsMetadata(true);
          MainStore.setMetadata(NregaFeature.values_);
          MainStore.setIsOpen(true);
        }

        if (deltaGFeature !== undefined) {
          setSelectedResource(deltaGFeature.values_);
          MainStore.setIsGroundWater(true);
          const clickedMwsId = deltaGFeature.get("uid");
          clickedGwMwsIdRef.current = clickedMwsId;

          const activeYear = useMainStore.getState().selectWellDepthYear;
          groundwaterRefs[0].current.setStyle(
            createGroundwaterMwsStyle(activeYear, clickedMwsId),
          );
        }

        if (fortnightFeature !== undefined) {
          MainStore.setFortnightData(fortnightFeature.values_);
        }

        if (waterBodyFeature !== undefined) {
          setSelectedResource(waterBodyFeature.values_);
          MainStore.setIsWaterBody(true);
        }

        if (croppingFeature !== undefined) {
          setSelectedResource(croppingFeature.values_);
          MainStore.setIsAgriculture(true);
          const src =
            AgriLayersRefs[1].current?.getSource()?.getFeatures() || [];
          const droughtMatch =
            src.find(
              (f) => String(f.get("uid")) === String(croppingFeature.values_.uid),
            ) ??
            mapRef.current.forEachFeatureAtPixel(e.pixel, (feature, layer) => {
              if (layer === AgriLayersRefs[1].current) return feature;
            });
          MainStore.setSelectedMwsDrought(droughtMatch?.values_ ?? null);
        }
      });
    } catch (error) {
      console.error("Error loading boundary:", error);
      const view = mapRef.current.getView();
      view.setCenter([78.9, 23.6]);
      view.setZoom(5);
    }
    setIsLoading(false);
  };

  const fetchResourcesLayers = async () => {
    setIsLoading(true);

    const settlementLayer = await getVectorLayers(
      "resources",
      "settlement_" +
        currentPlan.plan_id +
        "_" +
        `${districtName}_${blockName}`,
      true,
      true,
    );

    const wellLayer = await getVectorLayers(
      "resources",
      "well_" + currentPlan.plan_id + "_" + `${districtName}_${blockName}`,
      true,
      true,
    );

    const waterStructureLayer = await getVectorLayers(
      "resources",
      "waterbody_" + currentPlan.plan_id + "_" + `${districtName}_${blockName}`,
      true,
      true,
    );

    const croppingInfoLayer = await getVectorLayers(
      "resources",
      "cropping_" + currentPlan.plan_id + "_" + `${districtName}_${blockName}`,
      true,
      true,
    );

    const AgricultureWorkLayer = await getVectorLayers(
      "works",
      `plan_agri_${currentPlan.plan_id}_${districtName}_${blockName}`,
      true,
      true,
    );

    const GroundWaterWorkLayer = await getVectorLayers(
      "works",
      `plan_gw_${currentPlan.plan_id}_${districtName}_${blockName}`,
      true,
      true,
    );

    const livelihoodLayer = await getVectorLayers(
      "works",
      `livelihood_${currentPlan.plan_id}_${districtName}_${blockName}`,
      true,
      true,
    );

    settlementLayer.setStyle((feature) => {
      const key = getCoordKey(feature);
      const isSelected = key === selectedFeatureKeyRef.current;
      if (showOnlySelectedSettlementRef.current && !isSelected) return null;
      const base = new Style({
        image: new Icon({ src: settlementIcon, scale: 0.4 }),
        text: new Text({
          text: feature.values_.sett_name,
          font: "14px sans-serif",
          textAlign: "center",
          fill: new Fill({ color: "#111" }),
          stroke: new Stroke({ color: "#fff", width: 3 }),
          overflow: true,
          offsetY: 20,
        }),
      });
      return isSelected ? withSelection(feature, selectedFeatureKeyRef.current, base) : base;
    });

    wellLayer.setStyle(function (feature) {
      const status = feature.values_;
      let wellMaintenance = false;
      if (status.Well_usage !== undefined) {
        const m = status.Well_usage.match(
          /'is_maintenance_required'\s*:\s*'([^']*)'/i,
        );
        wellMaintenance = m ? m[1].toLowerCase() === "yes" : wellMaintenance;
      }
      if (status.Well_condi !== undefined) {
        const m = status.Well_condi.match(
          /'select_one_maintenance'\s*:\s*'([^']*)'/i,
        );
        wellMaintenance = m ? m[1].toLowerCase() === "yes" : wellMaintenance;
      }

      let base;
      if (status.status_re in iconsDetails.socialMapping_icons.well) {
        base = new Style({
          image: new Icon({
            image: new Icon({
              src: iconsDetails.socialMapping_icons.well[status.status_re],
            }),
          }),
        });
      } else if (wellMaintenance) {
        base = new Style({
          image: new Icon({
            src: iconsDetails.socialMapping_icons.well["maintenance"],
            scale: 0.5,
          }),
        });
      } else {
        base = new Style({
          image: new Icon({
            src: iconsDetails.socialMapping_icons.well["proposed"],
          }),
        });
      }
      return withSelection(feature, selectedFeatureKeyRef.current, base);
    });

    waterStructureLayer.setStyle(function (feature) {
      const status = feature.values_;
      let base;

      if (status.need_maint === "Yes") {
        try {
          if (
            status.wbs_type === "Trench cum bund network" ||
            status.wbs_type === "Water absorption trenches(WAT)" ||
            status.wbs_type === "Staggered Contour trenches(SCT)"
          ) {
            base = new Style({
              image: new Icon({
                src: iconsDetails.WB_Icons_Maintenance[status.wbs_type],
                scale: 0.6,
              }),
              text: new Text({
                text: status.wbs_type,
                font: "14px sans-serif",
                textAlign: "center",
                fill: new Fill({ color: "#111" }),
                stroke: new Stroke({ color: "#fff", width: 3 }),
                overflow: true,
                offsetY: 20,
              }),
            });
          } else {
            base = new Style({
              image: new Icon({
                src: iconsDetails.WB_Icons_Maintenance[status.wbs_type],
              }),
              text: new Text({
                text: status.wbs_type,
                font: "14px sans-serif",
                textAlign: "center",
                fill: new Fill({ color: "#111" }),
                stroke: new Stroke({ color: "#fff", width: 3 }),
                overflow: true,
                offsetY: 20,
              }),
            });
          }
        } catch (err) {
          console.log(status.wbs_type);
        }
      } else if (status.wbs_type in iconsDetails.WB_Icons) {
        base = new Style({
          image: new Icon({
            src: iconsDetails.WB_Icons[status.wbs_type],
          }),
          text: new Text({
            text: status.wbs_type,
            font: "14px sans-serif",
            textAlign: "center",
            fill: new Fill({ color: "#111" }),
            stroke: new Stroke({ color: "#fff", width: 3 }),
            overflow: true,
            offsetY: 20,
          }),
        });
      } else {
        base = new Style({
          image: new Icon({ src: LargeWaterBody }),
          text: new Text({
            text: status.wbs_type,
            font: "14px sans-serif",
            textAlign: "center",
            fill: new Fill({ color: "#111" }),
            stroke: new Stroke({ color: "#fff", width: 3 }),
            overflow: true,
            offsetY: 20,
          }),
        });
      }
      return base ? withSelection(feature, selectedFeatureKeyRef.current, base) : undefined;
    });

    croppingInfoLayer.setStyle(function (feature) {
      const base = new Style({
        image: new Icon({ src: CroppingIcon, scale: 0.8 }),
      });
      return withSelection(feature, selectedFeatureKeyRef.current, base);
    });

    AgricultureWorkLayer.setStyle(function (feature) {
      const status = feature.values_;
      let base;
      if (status.need_maint === "Yes") {
        base = new Style({
          image: new Icon({ src: IrrigationIconMaintenance }),
          text: new Text({
            text: status.TYPE_OF_WO,
            font: "14px sans-serif",
            textAlign: "center",
            fill: new Fill({ color: "#111" }),
            stroke: new Stroke({ color: "#fff", width: 3 }),
            overflow: true,
            offsetY: 20,
          }),
        });
      } else if (status.TYPE_OF_WO == "New farm pond") {
        base = new Style({
          image: new Icon({ src: farm_pond_proposed }),
          text: new Text({
            text: status.TYPE_OF_WO,
            font: "14px sans-serif",
            textAlign: "center",
            fill: new Fill({ color: "#111" }),
            stroke: new Stroke({ color: "#fff", width: 3 }),
            overflow: true,
            offsetY: 20,
          }),
        });
      } else if (status.TYPE_OF_WO == "Land leveling") {
        base = new Style({
          image: new Icon({ src: land_leveling_proposed }),
          text: new Text({
            text: status.TYPE_OF_WO,
            font: "14px sans-serif",
            textAlign: "center",
            fill: new Fill({ color: "#111" }),
            stroke: new Stroke({ color: "#fff", width: 3 }),
            overflow: true,
            offsetY: 20,
          }),
        });
      } else if (status.TYPE_OF_WO == "New well") {
        base = new Style({
          image: new Icon({ src: well_mrker }),
          text: new Text({
            text: status.TYPE_OF_WO,
            font: "14px sans-serif",
            textAlign: "center",
            fill: new Fill({ color: "#111" }),
            stroke: new Stroke({ color: "#fff", width: 3 }),
            overflow: true,
            offsetY: 20,
          }),
        });
      } else {
        base = new Style({
          image: new Icon({ src: IrrigationIcon }),
          text: new Text({
            text: status.TYPE_OF_WO,
            font: "14px sans-serif",
            textAlign: "center",
            fill: new Fill({ color: "#111" }),
            stroke: new Stroke({ color: "#fff", width: 3 }),
            overflow: true,
            offsetY: 20,
          }),
        });
      }
      return withSelection(feature, selectedFeatureKeyRef.current, base);
    });

    GroundWaterWorkLayer.setStyle(function (feature) {
      const status = feature.values_;
      const icon = status.need_maint === "Yes" ? RechargeIconMaintenance : RechargeIcon;
      const base = new Style({
        image: new Icon({ src: icon }),
        text: new Text({
          text: status.work_type,
          font: "14px sans-serif",
          textAlign: "center",
          fill: new Fill({ color: "#111" }),
          stroke: new Stroke({ color: "#fff", width: 3 }),
          overflow: true,
          offsetY: 20,
        }),
      });
      return withSelection(feature, selectedFeatureKeyRef.current, base);
    });

    livelihoodLayer.setStyle(function (feature) {
      let base;
      if (feature.values_.select_o_5 === "Yes") {
        base = new Style({ image: new Icon({ src: livelihoodIcon }) });
      } else if (feature.values_.select_o_6 === "Yes") {
        base = new Style({ image: new Icon({ src: fisheriesIcon }) });
      } else {
        base = new Style({ image: new Icon({ src: plantationsIcon }) });
      }
      return withSelection(feature, selectedFeatureKeyRef.current, base);
    });

    if (assetsLayerRefs[0].current !== null) {
      mapRef.current.removeLayer(assetsLayerRefs[0].current);
    }
    if (assetsLayerRefs[1].current !== null) {
      mapRef.current.removeLayer(assetsLayerRefs[1].current);
    }
    if (assetsLayerRefs[2].current !== null) {
      mapRef.current.removeLayer(assetsLayerRefs[2].current);
    }
    if (assetsLayerRefs[3].current !== null) {
      mapRef.current.removeLayer(assetsLayerRefs[3].current);
    }

    if (AgriLayersRefs[2].current !== null) {
      mapRef.current.removeLayer(AgriLayersRefs[2].current);
    }

    assetsLayerRefs[0].current = settlementLayer;
    assetsLayerRefs[1].current = wellLayer;
    assetsLayerRefs[2].current = waterStructureLayer;
    assetsLayerRefs[3].current = croppingInfoLayer;
    AgriLayersRefs[2].current = AgricultureWorkLayer;
    groundwaterRefs[3].current = GroundWaterWorkLayer;
    LivelihoodRefs[0].current = livelihoodLayer;

    mapRef.current.addLayer(assetsLayerRefs[0].current);
    mapRef.current.addLayer(assetsLayerRefs[1].current);
    mapRef.current.addLayer(assetsLayerRefs[2].current);
    //mapRef.current.addLayer(assetsLayerRefs[3].current);

    //? Adding Marker to the Map on Click
    const markerFeature = new Feature();
    const iconStyle = new Style({
      image: new Icon({
        anchor: [0.5, 46],
        anchorXUnits: "fraction",
        anchorYUnits: "pixels",
        src: mapMarker,
      }),
    });
    MapMarkerRef.current = new VectorLayer({
      map: mapRef.current,
      source: new VectorSource({
        features: [markerFeature],
      }),
      style: iconStyle,
    });

    mapRef.current.on("click", (e) => {
      if (useMainStore.getState().currentScreen === "HomeScreen") return;

      setFeatureStat(false);
      setMarkerPlaced(true);
      setMarkerCoords(e.coordinate);
      MainStore.setIsResource(false);

      markerFeature.setGeometry(new Point(e.coordinate));
      MapMarkerRef.current.setVisible(true);

      const selectFeature = (feature, layer) => {
        const prevLayer = selectedLayerRef.current;
        selectedFeatureKeyRef.current = getCoordKey(feature);
        selectedLayerRef.current = layer;
        if (prevLayer && prevLayer !== layer) {
          prevLayer.getSource()?.changed();
        }
        layer.getSource()?.changed();
      };

      mapRef.current.forEachFeatureAtPixel(e.pixel, (feature, layer) => {
        if (layer === assetsLayerRefs[0].current) {
          MainStore.setResourceType("Settlement");
          setFeatureStat(true);
          setSelectedResource(feature.values_);
          selectFeature(feature, layer);
          MainStore.setSettlementName(feature.values_.sett_name);
          MainStore.setIsResource(true);
          MainStore.setIsResourceOpen(true);
        } else if (layer === assetsLayerRefs[1].current) {
          MainStore.setResourceType("Well");
          setSelectedResource(feature.values_);
          setFeatureStat(true);
          selectFeature(feature, layer);
          MainStore.setIsResource(true);
          MainStore.setIsResourceOpen(true);
        } else if (layer === assetsLayerRefs[2].current) {
          MainStore.setResourceType("Waterbody");
          setSelectedResource(feature.values_);
          setFeatureStat(true);
          selectFeature(feature, layer);
          MainStore.setIsResource(true);
          MainStore.setIsResourceOpen(true);
        } else if (layer === assetsLayerRefs[3].current) {
          MainStore.setResourceType("Cropping");
          setSelectedResource(feature.values_);
          setFeatureStat(true);
          selectFeature(feature, layer);
          MainStore.setIsResource(true);
          MainStore.setIsResourceOpen(true);
        } else if (layer === LivelihoodRefs[0].current) {
          MainStore.setResourceType("Livelihood");
          setSelectedResource(feature.values_);
          setFeatureStat(true);
          selectFeature(feature, layer);
          MainStore.setIsResource(true);
        } else if (layer === groundwaterRefs[3].current) {
          MainStore.setResourceType("Recharge");
          setSelectedResource(feature.values_);
          setFeatureStat(true);
          selectFeature(feature, layer);
          MainStore.setIsResource(true);
        } else if (layer === AgriLayersRefs[2].current) {
          setFeatureStat(true);
          setSelectedResource(feature.values_);
          MainStore.setResourceType("Irrigation");
          selectFeature(feature, layer);
          MainStore.setIsResource(true);
        } else if (layer === AgrohorticulureWorksRef.current) {
          setFeatureStat(true);
          setSelectedResource(feature.values_);
          MainStore.setResourceType("Agrohorticulture");
          selectFeature(feature, layer);
          MainStore.setIsResource(true);
          MainStore.setIsResourceOpen(true);
        }
      });
    });
    setIsLoading(false);
  };

  const refreshResourceLayers = async () => {
    if (currentScreen === "Resource_mapping") {
      mapRef.current.removeLayer(assetsLayerRefs[currentStep].current);

      if (currentStep === 0) {
        const settlementLayer = await getVectorLayers(
          "resources",
          "settlement_" +
            currentPlan.plan_id +
            "_" +
            `${districtName}_${blockName}`,
          true,
          true,
        );

        settlementLayer.setStyle((feature) => {
          const key = getCoordKey(feature);
          const isSelected = key === selectedFeatureKeyRef.current;
          if (showOnlySelectedSettlementRef.current && !isSelected) return null;
          const base = new Style({
            image: new Icon({ src: settlementIcon, scale: 0.4 }),
            text: new Text({
              text: feature.values_.sett_name,
              font: "14px sans-serif",
              textAlign: "center",
              fill: new Fill({ color: "#111" }),
              stroke: new Stroke({ color: "#fff", width: 3 }),
              overflow: true,
              offsetY: 20,
            }),
          });
          return isSelected ? withSelection(feature, selectedFeatureKeyRef.current, base) : base;
        });

        assetsLayerRefs[0].current = settlementLayer;

        try {
          await settlementLayer.loadPromise;
          const tol = 1e-6;
          const newFeature = settlementLayer
            .getSource()
            .getFeatures()
            .find((feature) => {
              const [x, y] = feature.getGeometry().getCoordinates();
              return (
                Math.abs(x - MainStore.markerCoords[0]) < tol &&
                Math.abs(y - MainStore.markerCoords[1]) < tol
              );
            });

          if (newFeature) {
            MainStore.setSettlementName(newFeature.values_.sett_name);
            MainStore.setSelectedResource(newFeature.values_);
            MainStore.setResourceType("Settlement");
            MainStore.setFeatureStat(false);
            MainStore.setIsResource(false);
            selectedFeatureKeyRef.current = getCoordKey(newFeature);
            selectedLayerRef.current = assetsLayerRefs[0].current;
            assetsLayerRefs[0].current?.getSource()?.changed();
            MainStore.setCurrentStep(1);
          }
        } catch (e) {
          console.log("Auto-select settlement after submission failed", e);
        }
      } else if (currentStep === 1) {
        const wellLayer = await getVectorLayers(
          "resources",
          "well_" + currentPlan.plan_id + "_" + `${districtName}_${blockName}`,
          true,
          true,
        );

        wellLayer.setStyle(function (feature) {
          const status = feature.values_;
          const m = status.Well_usage.match(
            /'is_maintenance_required'\s*:\s*'([^']*)'/i,
          );
          const wellMaintenance = m ? m[1].toLowerCase() === "yes" : null;

          let base;
          if (status.status_re in iconsDetails.socialMapping_icons.well) {
            base = new Style({
              image: new Icon({
                src: iconsDetails.socialMapping_icons.well[status.status_re],
              }),
            });
          } else if (wellMaintenance) {
            base = new Style({
              image: new Icon({
                src: iconsDetails.socialMapping_icons.well["maintenance"],
                scale: 0.5,
              }),
            });
          } else {
            base = new Style({
              image: new Icon({
                src: iconsDetails.socialMapping_icons.well["proposed"],
              }),
            });
          }
          return withSelection(feature, selectedFeatureKeyRef.current, base);
        });

        assetsLayerRefs[1].current = wellLayer;
      } else if (currentStep === 2) {
        const waterStructureLayer = await getVectorLayers(
          "resources",
          "waterbody_" +
            currentPlan.plan_id +
            "_" +
            `${districtName}_${blockName}`,
          true,
          true,
        );

        waterStructureLayer.setStyle(function (feature) {
          const status = feature.values_;
          let base;

          if (status.need_maint === "Yes") {
            try {
              if (
                status.wbs_type === "Trench cum bund network" ||
                status.wbs_type === "Water absorption trenches(WAT)" ||
                status.wbs_type === "Staggered Contour trenches(SCT)"
              ) {
                base = new Style({
                  image: new Icon({
                    src: iconsDetails.WB_Icons_Maintenance[status.wbs_type],
                    scale: 0.6,
                  }),
                  text: new Text({
                    text: status.wbs_type,
                    font: "14px sans-serif",
                    textAlign: "center",
                    fill: new Fill({ color: "#111" }),
                    stroke: new Stroke({ color: "#fff", width: 3 }),
                    overflow: true,
                    offsetY: 20,
                  }),
                });
              } else {
                base = new Style({
                  image: new Icon({
                    src: iconsDetails.WB_Icons_Maintenance[status.wbs_type],
                  }),
                  text: new Text({
                    text: status.wbs_type,
                    font: "14px sans-serif",
                    textAlign: "center",
                    fill: new Fill({ color: "#111" }),
                    stroke: new Stroke({ color: "#fff", width: 3 }),
                    overflow: true,
                    offsetY: 20,
                  }),
                });
              }
            } catch (err) {
              console.log(status.wbs_type);
            }
          } else if (status.wbs_type in iconsDetails.WB_Icons) {
            base = new Style({
              image: new Icon({
                src: iconsDetails.WB_Icons[status.wbs_type],
              }),
              text: new Text({
                text: status.wbs_type,
                font: "14px sans-serif",
                textAlign: "center",
                fill: new Fill({ color: "#111" }),
                stroke: new Stroke({ color: "#fff", width: 3 }),
                overflow: true,
                offsetY: 20,
              }),
            });
          } else {
            base = new Style({
              image: new Icon({ src: LargeWaterBody }),
              text: new Text({
                text: status.wbs_type,
                font: "14px sans-serif",
                textAlign: "center",
                fill: new Fill({ color: "#111" }),
                stroke: new Stroke({ color: "#fff", width: 3 }),
                overflow: true,
                offsetY: 20,
              }),
            });
          }
          return base ? withSelection(feature, selectedFeatureKeyRef.current, base) : undefined;
        });

        assetsLayerRefs[2].current = waterStructureLayer;
      } else if(currentStep > 2){
        
        const croppingInfoLayer = await getVectorLayers(
          "resources",
          "cropping_" + currentPlan.plan_id + "_" + `${districtName}_${blockName}`,
          true,
          true,
        );

        croppingInfoLayer.setStyle(function (feature) {
          const base = new Style({ image: new Icon({ src: CroppingIcon, scale: 0.8 }) });
          return withSelection(feature, selectedFeatureKeyRef.current, base);
        });

        assetsLayerRefs[3].current = croppingInfoLayer;
      }

      if (assetsLayerRefs[currentStep].current) {
        mapRef.current.addLayer(assetsLayerRefs[currentStep].current);
      }
    } else if (currentScreen === "Groundwater") {
      const GroundWaterWorkLayer = await getVectorLayers(
        "works",
        `plan_gw_${currentPlan.plan_id}_${districtName}_${blockName}`,
        true,
        true,
      );
      GroundWaterWorkLayer.setStyle(function (feature) {
        const status = feature.values_;
        const icon = status.need_maint === "Yes" ? RechargeIconMaintenance : RechargeIcon;
        const base = new Style({
          image: new Icon({ src: icon }),
          text: new Text({
            text: status.work_type,
            font: "14px sans-serif",
            textAlign: "center",
            fill: new Fill({ color: "#111" }),
            stroke: new Stroke({ color: "#fff", width: 3 }),
            overflow: true,
            offsetY: 20,
          }),
        });
        return withSelection(feature, selectedFeatureKeyRef.current, base);
      });

      mapRef.current.removeLayer(groundwaterRefs[2].current);
      groundwaterRefs[3].current = GroundWaterWorkLayer;
      mapRef.current.addLayer(groundwaterRefs[3].current);
    } else if (currentScreen === "Agriculture") {
      const AgricultureWorkLayer = await getVectorLayers(
        "works",
        `plan_agri_${currentPlan.plan_id}_${districtName}_${blockName}`,
        true,
        true,
      );
      AgricultureWorkLayer.setStyle(function (feature) {
        const status = feature.values_;
        let base;
        if (status.need_maint === "Yes") {
          base = new Style({
            image: new Icon({ src: IrrigationIconMaintenance }),
            text: new Text({
              text: status.TYPE_OF_WO,
              font: "14px sans-serif",
              textAlign: "center",
              fill: new Fill({ color: "#111" }),
              stroke: new Stroke({ color: "#fff", width: 3 }),
              overflow: true,
              offsetY: 20,
            }),
          });
        } else if (status.TYPE_OF_WO == "New farm pond") {
          base = new Style({
            image: new Icon({ src: farm_pond_proposed }),
            text: new Text({
              text: status.TYPE_OF_WO,
              font: "14px sans-serif",
              textAlign: "center",
              fill: new Fill({ color: "#111" }),
              stroke: new Stroke({ color: "#fff", width: 3 }),
              overflow: true,
              offsetY: 20,
            }),
          });
        } else if (status.TYPE_OF_WO == "Land leveling") {
          base = new Style({
            image: new Icon({ src: land_leveling_proposed }),
            text: new Text({
              text: status.TYPE_OF_WO,
              font: "14px sans-serif",
              textAlign: "center",
              fill: new Fill({ color: "#111" }),
              stroke: new Stroke({ color: "#fff", width: 3 }),
              overflow: true,
              offsetY: 20,
            }),
          });
        } else if (status.TYPE_OF_WO == "New well") {
          base = new Style({
            image: new Icon({ src: well_mrker }),
            text: new Text({
              text: status.TYPE_OF_WO,
              font: "14px sans-serif",
              textAlign: "center",
              fill: new Fill({ color: "#111" }),
              stroke: new Stroke({ color: "#fff", width: 3 }),
              overflow: true,
              offsetY: 20,
            }),
          });
        } else {
          base = new Style({
            image: new Icon({ src: IrrigationIcon }),
            text: new Text({
              text: status.TYPE_OF_WO,
              font: "14px sans-serif",
              textAlign: "center",
              fill: new Fill({ color: "#111" }),
              stroke: new Stroke({ color: "#fff", width: 3 }),
              overflow: true,
              offsetY: 20,
            }),
          });
        }
        return withSelection(feature, selectedFeatureKeyRef.current, base);
      });

      mapRef.current.removeLayer(AgriLayersRefs[2].current);
      AgriLayersRefs[2].current = AgricultureWorkLayer;
      mapRef.current.addLayer(AgriLayersRefs[2].current);
    } else if (currentScreen === "Livelihood") {
      const livelihoodLayer = await getVectorLayers(
        "works",
        `livelihood_${currentPlan.plan_id}_${districtName}_${blockName}`,
        true,
        true,
      );
      livelihoodLayer.setStyle(function (feature) {
        let base;
        if (feature.values_.select_o_3 === "Yes") {
          base = new Style({ image: new Icon({ src: livelihoodIcon }) });
        } else if (feature.values_.select_one === "Yes") {
          base = new Style({ image: new Icon({ src: fisheriesIcon }) });
        } else {
          base = new Style({ image: new Icon({ src: plantationsIcon }) });
        }
        return withSelection(feature, selectedFeatureKeyRef.current, base);
      });
      mapRef.current.removeLayer(LivelihoodRefs[0].current);
      LivelihoodRefs[0].current = livelihoodLayer;
      mapRef.current.addLayer(LivelihoodRefs[0].current);
    } else if (currentScreen === "Agrohorticulture") {
      const agroWorksLayer = await getVectorLayers(
        "works",
        `agrohorticulture_${currentPlan.plan_id}_${districtName}_${blockName}`,
        true,
        true,
      );
      agroWorksLayer.setStyle(function (feature) {
        return new Style({
          image: new Icon({ src: agrohorticultureTreeIcon, scale: 0.8 }),
          text: new Text({
            text: feature.values_.work_type ?? "",
            font: "13px sans-serif",
            textAlign: "center",
            fill: new Fill({ color: "#111" }),
            stroke: new Stroke({ color: "#fff", width: 3 }),
            overflow: true,
            offsetY: 22,
          }),
        });
      });
      if (AgrohorticulureWorksRef.current !== null) {
        mapRef.current.removeLayer(AgrohorticulureWorksRef.current);
      }
      AgrohorticulureWorksRef.current = agroWorksLayer;
      mapRef.current.addLayer(AgrohorticulureWorksRef.current);
    }
  };

  const updateLayersOnStep = async () => {
    const layerCollection = mapRef.current.getLayers();

    if (currentScreen === "Resource_mapping") {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current &&
            layer !== MapMarkerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      MapMarkerRef.current.setVisible(false);
      setMarkerPlaced(false);

      showOnlySelectedSettlementRef.current = currentStep > 0;
      if (currentStep > 0 && assetsLayerRefs[0].current) {
        mapRef.current.addLayer(assetsLayerRefs[0].current);
        assetsLayerRefs[0].current.getSource()?.changed();
      }
      if (assetsLayerRefs[currentStep].current) {
        mapRef.current.addLayer(assetsLayerRefs[currentStep].current);
      }
      if (currentStep === 2) {
        if (WaterbodiesLayerRef.current === null) {
          const waterBodyLayers = await getWebglVectorLayers(
            "swb",
            `surface_waterbodies_${districtName}_${blockName}`,
            true,
            true,
          );
          WaterbodiesLayerRef.current = waterBodyLayers;
        }
        mapRef.current.addLayer(WaterbodiesLayerRef.current);
      }
    } else if (currentScreen === "Groundwater") {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current &&
            layer !== MapMarkerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      //? Code has been changed here from previous ones, the previous was working fine, check previous commit and match the changes, the offline has the code in the commit before this
      // Step 0
      if (currentStep === 0) {
        if (groundwaterRefs[2].current !== null) {
          mapRef.current.addLayer(groundwaterRefs[2].current); // Fortnight layer
        }
        if (groundwaterRefs[0].current !== null) {
          mapRef.current.addLayer(groundwaterRefs[0].current); // Well depth layer
        }

        mapRef.current.addLayer(assetsLayerRefs[0].current); // Settlement layer
        mapRef.current.addLayer(assetsLayerRefs[2].current);
        mapRef.current.addLayer(groundwaterRefs[3].current); // Works layer
      }

      // Step 1: In the planning step
      // TODO: Should I show works layer in both the steps?
      if (currentStep === 1) {
        mapRef.current.addLayer(ClartLayerRef.current); // CLART layer
        mapRef.current.addLayer(groundwaterRefs[1].current); // Drainage layer
        mapRef.current.addLayer(groundwaterRefs[3].current); // Works layer
        mapRef.current.addLayer(assetsLayerRefs[2].current);
      }

      // Step 2: Planning Site Phase
      if (currentStep === 2) {
        //const layers = mapRef.current.getLayers();

        // Add Stream Order layer first (at the very bottom, position 1 after base layer)
        mapRef.current.addLayer(groundwaterRefs[4].current);

        mapRef.current.addLayer(groundwaterRefs[1].current); // Drainage layer
        mapRef.current.addLayer(groundwaterRefs[3].current); // Works layer
        mapRef.current.addLayer(assetsLayerRefs[0].current); // Settlement layer
        mapRef.current.addLayer(assetsLayerRefs[2].current); // Water structures
      }
    } else if (currentScreen === "Agriculture") {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current &&
            layer !== AgriLayersRefs[0].current &&
            layer !== MapMarkerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      if (currentStep === 0) {
        const { lulcYears, lulcYearIdx } = useMainStore.getState();
        const activeYearKey = lulcYears[lulcYearIdx]?.key;
        const activeLulcLayer = activeYearKey
          ? lulcLayersMapRef.current[activeYearKey]
          : null;
        if (
          activeLulcLayer &&
          !layerCollection.getArray().includes(activeLulcLayer)
        ) {
          mapRef.current.addLayer(activeLulcLayer);
        }
        mapRef.current.addLayer(AgriLayersRefs[0].current);
        mapRef.current.addLayer(AgriLayersRefs[1].current);
        mapRef.current.addLayer(AgriLayersRefs[2].current);
        mapRef.current.addLayer(assetsLayerRefs[0].current);
        mapRef.current.addLayer(assetsLayerRefs[1].current);
        mapRef.current.addLayer(assetsLayerRefs[2].current);
      }
      if (currentStep === 1) {
        mapRef.current.addLayer(ClartLayerRef.current);
        mapRef.current.addLayer(groundwaterRefs[1].current);

        LayersStore.setCLARTLayer(true);
        LayersStore.setTerrainLayer(false);

        //mapRef.current.addLayer(assetsLayerRefs[1].current)
        mapRef.current.addLayer(assetsLayerRefs[2].current);
        mapRef.current.addLayer(AgriLayersRefs[2].current);
      }
    } else if (currentScreen === "Livelihood") {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      if (currentStep === 0) {
        mapRef.current.addLayer(assetsLayerRefs[0].current);
      }

      MapMarkerRef.current.setVisible(false);
      setMarkerPlaced(false);

      if (currentStep > 0) {
        if (assetsLayerRefs[0].current) {
          mapRef.current.addLayer(assetsLayerRefs[0].current);
        }
        mapRef.current.addLayer(LivelihoodRefs[0].current);
      }
    } else if (currentScreen === "Agrohorticulture") {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      if (AgrohorticulureRefs[0].current !== null) {
        mapRef.current.addLayer(AgrohorticulureRefs[0].current);
      }

      mapRef.current.addLayer(assetsLayerRefs[0].current);

      if (AgrohorticulureWorksRef.current !== null) {
        mapRef.current.addLayer(AgrohorticulureWorksRef.current);
      }
    } else if (currentScreen === "ForestRestoration") {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      if (ForestRestorationRefs[0].current !== null) {
        mapRef.current.addLayer(ForestRestorationRefs[0].current);
      }
    }
  };

  const updateLayersOnScreen = async () => {
    const layerCollection = mapRef.current.getLayers();
    setIsLoading(true);
    if (currentScreen === "HomeScreen") {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });
      if (NregaWorkLayerRef.current !== null) {
        mapRef.current.addLayer(NregaWorkLayerRef.current);
      }
      if (assetsLayerRefs[0].current !== null) {
        mapRef.current.addLayer(assetsLayerRefs[0].current);
        mapRef.current.addLayer(assetsLayerRefs[1].current);
        assetsLayerRefs[2].current.setStyle(getWaterStructureStyle);
        mapRef.current.addLayer(assetsLayerRefs[2].current);
      }
      if (MapMarkerRef.current !== null) {
        MapMarkerRef.current.setVisible(false);
        MapMarkerRef.current.getSource().getFeatures().forEach(
          (f) => f.setGeometry(undefined),
        );
        selectedLayerRef.current?.getSource()?.changed();
        selectedFeatureKeyRef.current = null;
        selectedLayerRef.current = null;
        showOnlySelectedSettlementRef.current = false;
        assetsLayerRefs[0].current?.getSource()?.changed();
      }
      setMarkerPlaced(false);
      setFeatureStat(false);
    } else if (currentScreen === "Resource_mapping") {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current &&
            layer !== MapMarkerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });
      showOnlySelectedSettlementRef.current = false;
      if (assetsLayerRefs[currentStep].current) {
        mapRef.current.addLayer(assetsLayerRefs[currentStep].current);
      }
      MainStore.setFeatureStat(false);
      MainStore.setMarkerPlaced(false);
    } else if (currentScreen === "Groundwater") {
      // Show loader at the start
      setIsLoading(true);

      try {
        layerCollection
          .getArray()
          .slice()
          .forEach((layer) => {
            if (
              layer !== baseLayerRef.current &&
              layer !== AdminLayerRef.current
            ) {
              layerCollection.remove(layer);
            }
          });

        // Collect all loading promises
        const loadingPromises = [];

        if (groundwaterRefs[0].current === null && currentStep === 0) {
          const deltaGWellDepth = await getVectorLayers(
            "mws_layers",
            "deltaG_well_depth_" + `${districtName}_${blockName}`,
            true,
            true,
          );
          groundwaterRefs[0].current = deltaGWellDepth;
          if (deltaGWellDepth.loadPromise) {
            loadingPromises.push(deltaGWellDepth.loadPromise);
          }
        }

        if (groundwaterRefs[2].current === null && currentStep === 0) {
          const deltaGWellDepthFortnight = await getVectorLayers(
            "mws_layers",
            "deltaG_fortnight_" + `${districtName}_${blockName}`,
            true,
            true,
          );
          groundwaterRefs[2].current = deltaGWellDepthFortnight;
          if (deltaGWellDepthFortnight.loadPromise) {
            loadingPromises.push(deltaGWellDepthFortnight.loadPromise);
          }
        }

        if (groundwaterRefs[1].current === null) {
          const drainageLayer = await getWebglVectorLayers(
            "drainage",
            `${districtName}_${blockName}`,
            true,
            true,
          );
          groundwaterRefs[1].current = drainageLayer;
          if (drainageLayer.loadPromise) {
            loadingPromises.push(drainageLayer.loadPromise);
          }
        }

        // MARK: Clart layer definition, fetch from Geoserver
        if (ClartLayerRef.current === null) {
          const ClartLayer = await getImageLayer(
            "clart",
            `${districtName}_${blockName}` + "_clart",
            true,
            "",
          );
          ClartLayer.setOpacity(0.4);
          ClartLayerRef.current = ClartLayer;
          if (ClartLayer.loadPromise) {
            loadingPromises.push(ClartLayer.loadPromise);
          }
        }

        if (TerrainLayerRef.current === null) {
          const TerrainLayer = await getImageLayer(
            "terrain",
            `${districtName}_${blockName}` + "_terrain_raster",
            true,
            "Terrain_Style_11_Classes",
          );
          TerrainLayer.setOpacity(0.4);
          TerrainLayerRef.current = TerrainLayer;
          if (TerrainLayer.loadPromise) {
            loadingPromises.push(TerrainLayer.loadPromise);
          }
        }

        if (groundwaterRefs[4].current === null) {
          const StreamOrderLayer = await getImageLayer(
            "stream_order",
            `stream_order_${districtName}_${blockName}_raster`,
            true,
            "",
            getStreamOrderSld(`stream_order:stream_order_${districtName}_${blockName}_raster`),
          );
          StreamOrderLayer.setOpacity(0.6);
          groundwaterRefs[4].current = StreamOrderLayer;
          if (StreamOrderLayer.loadPromise) {
            loadingPromises.push(StreamOrderLayer.loadPromise);
          }
        }

        if (DrainageLineLayerRef.current === null) {
          const DrainageLineLayer = await getImageLayer(
            "distance_nearest_upstream_DL",
            `distance_to_drainage_line_${districtName}_${blockName}_raster`,
            false,
            "",
          );
          DrainageLineLayer.setOpacity(0.6);
          DrainageLineLayerRef.current = DrainageLineLayer;
          if (DrainageLineLayer.loadPromise) {
            loadingPromises.push(DrainageLineLayer.loadPromise);
          }
        }

        if (CatchmentAreaLayerRef.current === null) {
          const CatchmentAreaLayer = await getImageLayer(
            "catchment_area_singleflow",
            `catchment_area_${districtName}_${blockName}_raster`,
            false,
            "",
          );
          CatchmentAreaLayer.setOpacity(0.6);
          CatchmentAreaLayerRef.current = CatchmentAreaLayer;
          if (CatchmentAreaLayer.loadPromise) {
            loadingPromises.push(CatchmentAreaLayer.loadPromise);
          }
        }

        if (groundwaterRefs[5].current === null) {
          const NaturalDepressionLayer = await getImageLayer(
            "natural_depression",
            `natural_depression_${districtName}_${blockName}_raster`,
            false,
            "",
          );
          NaturalDepressionLayer.setOpacity(0.6);
          groundwaterRefs[5].current = NaturalDepressionLayer;
          if (NaturalDepressionLayer.loadPromise) {
            loadingPromises.push(NaturalDepressionLayer.loadPromise);
          }
        }

        // MARK: Groundwater MWS map color coding (Annual Water Balance DeltaG)
        clickedGwMwsIdRef.current = null;
        groundwaterRefs[0].current.setStyle(
          createGroundwaterMwsStyle(useMainStore.getState().selectWellDepthYear),
        );

        mapRef.current.addLayer(groundwaterRefs[2].current);
        mapRef.current.addLayer(groundwaterRefs[currentStep].current);
        mapRef.current.addLayer(assetsLayerRefs[0].current);
        mapRef.current.addLayer(groundwaterRefs[3].current);

        assetsLayerRefs[2].current.setStyle(function (feature) {
          if (
            shouldShowWaterStructure(feature.get("wbs_type"), "Groundwater")
          ) {
            return getWaterStructureStyle(feature);
          }
          return null;
        });
        mapRef.current.addLayer(assetsLayerRefs[2].current);

        LayersStore.setAdminBoundary(true);
        LayersStore.setWellDepth(true);
        LayersStore.setSettlementLayer(true);
        LayersStore.setWaterStructure(true);
        LayersStore.setWorkGroundwater(true);

        // Wait for all layers to finish loading their data
        await Promise.allSettled(loadingPromises);

        // Dynamically extract available annual water balance years (YYYY_YYYY)
        const gwFeatures =
          groundwaterRefs[0].current?.getSource()?.getFeatures() || [];
        if (gwFeatures.length > 0) {
          const yearKeySet = new Set();
          gwFeatures.forEach((feature) => {
            const props = feature.getProperties();
            Object.keys(props).forEach((key) => {
              if (ANNUAL_WATER_BALANCE_YEAR_KEY.test(key)) {
                yearKeySet.add(key);
              }
            });
          });
          const sortedYearKeys = Array.from(yearKeySet).sort();
          if (sortedYearKeys.length > 0) {
            const dynamicYears = [
              { value: "ALL", label: "All Years (Avg)" },
              ...sortedYearKeys.map((key) => {
                const [start, end] = key.split("_");
                return { value: key, label: `${start}-${end.slice(-2)}` };
              }),
            ];
            const prevYears = useMainStore.getState().wellDepthYears;
            const currentSelected = useMainStore.getState().selectWellDepthYear;
            MainStore.setWellDepthYears(dynamicYears);
            const nextSelected =
              prevYears.length === 0 ||
              !dynamicYears.some((y) => y.value === currentSelected)
                ? sortedYearKeys[sortedYearKeys.length - 1]
                : currentSelected;
            MainStore.setSelectedWellDepthYear(nextSelected);
            groundwaterRefs[0].current.setStyle(
              createGroundwaterMwsStyle(nextSelected, clickedGwMwsIdRef.current),
            );
          }
        }
      } catch (error) {
        console.error("Error loading groundwater layers:", error);
        // Optionally show error toast/notification to user
      } finally {
        // Hide loader when everything is done
        setIsLoading(false);
      }
    } else if (currentScreen === "SurfaceWater") {
      // Show loader at the start
      setIsLoading(true);

      try {
        layerCollection
          .getArray()
          .slice()
          .forEach((layer) => {
            if (
              layer !== baseLayerRef.current &&
              layer !== AdminLayerRef.current
            ) {
              layerCollection.remove(layer);
            }
          });

        // Collect all loading promises
        const loadingPromises = [];

        if (WaterbodiesLayerRef.current === null && currentStep === 0) {
          const waterBodyLayers = await getWebglVectorLayers(
            "swb",
            `surface_waterbodies_${districtName}_${blockName}`,
            true,
            true,
          );
          WaterbodiesLayerRef.current = waterBodyLayers;
          if (waterBodyLayers.loadPromise) {
            loadingPromises.push(waterBodyLayers.loadPromise);
          }
        }

        if (groundwaterRefs[1].current === null && currentStep === 0) {
          const drainageLayer = await getWebglVectorLayers(
            "drainage",
            `${districtName}_${blockName}`,
            true,
            true,
          );
          groundwaterRefs[1].current = drainageLayer;
          if (drainageLayer.loadPromise) {
            loadingPromises.push(drainageLayer.loadPromise);
          }
        }

        assetsLayerRefs[2].current.setStyle(function (feature) {
          if (
            shouldShowWaterStructure(feature.get("wbs_type"), "SurfaceWater")
          ) {
            return getWaterStructureStyle(feature);
          }
          return null;
        });

        mapRef.current.addLayer(NregaWorkLayerRef.current);
        mapRef.current.addLayer(WaterbodiesLayerRef.current);
        mapRef.current.addLayer(groundwaterRefs[1].current);
        mapRef.current.addLayer(assetsLayerRefs[2].current);

        // Wait for all layers to finish loading their data
        await Promise.allSettled(loadingPromises);
      } catch (error) {
        console.error("Error loading surface water layers:", error);
        // Optionally show error toast/notification to user
      } finally {
        // Hide loader when everything is done
        setIsLoading(false);
      }
    } else if (currentScreen === "Agriculture") {
      // Show loader at the start
      setIsLoading(true);

      try {
        layerCollection
          .getArray()
          .slice()
          .forEach((layer) => {
            if (
              layer !== baseLayerRef.current &&
              layer !== AdminLayerRef.current
            ) {
              layerCollection.remove(layer);
            }
          });

        // Collect all loading promises
        const loadingPromises = [];

        // Discover available LULC years for this block in parallel with vector layers
        const blockKey = `${districtName}_${blockName}`;
        const existingLulcYears = useMainStore.getState().lulcYears;
        const shouldDiscoverLulcYears =
          lulcYearsBlockKeyRef.current !== blockKey ||
          existingLulcYears.length === 0;
        const lulcYearsPromise = shouldDiscoverLulcYears
          ? getAvailableLulcYears(districtName, blockName)
          : Promise.resolve(existingLulcYears);

        if (AgriLayersRefs[0].current === null) {
          let CroppingIntensity = await getWebglVectorLayers(
            "crop_intensity",
            `${districtName}_${blockName}_intensity`,
            true,
            true,
          );
          AgriLayersRefs[0].current = CroppingIntensity;
          if (CroppingIntensity.loadPromise) {
            loadingPromises.push(CroppingIntensity.loadPromise);
          }
        }
        if (AgriLayersRefs[1].current === null) {
          let DroughtIntensity = await getWebglVectorLayers(
            "drought",
            `${districtName}_${blockName}_drought`,
            true,
            true,
          );
          AgriLayersRefs[1].current = DroughtIntensity;
          if (DroughtIntensity.loadPromise) {
            loadingPromises.push(DroughtIntensity.loadPromise);
          }
        }

        const availableLulcYears = await lulcYearsPromise;
        let initialLulcIdx = useMainStore.getState().lulcYearIdx;
        if (shouldDiscoverLulcYears) {
          if (lulcYearsBlockKeyRef.current !== blockKey) {
            lulcLayersMapRef.current = {};
          }
          lulcYearsBlockKeyRef.current = blockKey;
          initialLulcIdx =
            availableLulcYears.length > 0 ? availableLulcYears.length - 1 : 0;
        } else if (initialLulcIdx >= availableLulcYears.length) {
          initialLulcIdx = Math.max(0, availableLulcYears.length - 1);
        }

        const initialYearKey = availableLulcYears[initialLulcIdx]?.key;
        if (initialYearKey && !lulcLayersMapRef.current[initialYearKey]) {
          let lulcLayer = await getImageLayer(
            "LULC_level_3",
            `LULC_${initialYearKey}_${districtName}_${blockName}_level_3`,
            true,
            "lulc_level_3_style",
          );
          lulcLayer.setOpacity(0.6);
          lulcLayersMapRef.current[initialYearKey] = lulcLayer;
          if (lulcLayer.loadPromise) {
            loadingPromises.push(lulcLayer.loadPromise);
          }
        }
        if (TerrainLayerRef.current === null) {
          const TerrainLayer = await getImageLayer(
            "terrain",
            `${districtName}_${blockName}` + "_terrain_raster",
            true,
            "Terrain_Style_11_Classes",
          );
          TerrainLayer.setOpacity(0.4);
          TerrainLayerRef.current = TerrainLayer;
          if (TerrainLayer.loadPromise) {
            loadingPromises.push(TerrainLayer.loadPromise);
          }
        }
        if (ClartLayerRef.current === null) {
          const ClartLayer = await getImageLayer(
            "clart",
            `${districtName}_${blockName}` + "_clart",
            true,
            "",
          );
          ClartLayer.setOpacity(0.4);
          ClartLayerRef.current = ClartLayer;
          if (ClartLayer.loadPromise) {
            loadingPromises.push(ClartLayer.loadPromise);
          }
        }
        if (groundwaterRefs[1].current === null) {
          const drainageLayer = await getWebglVectorLayers(
            "drainage",
            `${districtName}_${blockName}`,
            true,
            true,
          );
          groundwaterRefs[1].current = drainageLayer;
          if (drainageLayer.loadPromise) {
            loadingPromises.push(drainageLayer.loadPromise);
          }
        }
        if (useMainStore.getState().currentScreen !== "Agriculture") {
          return;
        }
        const initialLulcLayer = initialYearKey
          ? lulcLayersMapRef.current[initialYearKey]
          : null;
        if (
          initialLulcLayer &&
          !layerCollection.getArray().includes(initialLulcLayer)
        ) {
          mapRef.current.addLayer(initialLulcLayer);
        }
        mapRef.current.addLayer(AgriLayersRefs[0].current);
        mapRef.current.addLayer(AgriLayersRefs[1].current);
        mapRef.current.addLayer(AgriLayersRefs[2].current);
        mapRef.current.addLayer(assetsLayerRefs[0].current);
        mapRef.current.addLayer(assetsLayerRefs[1].current);

        assetsLayerRefs[2].current.setStyle(function (feature) {
          if (
            shouldShowWaterStructure(feature.get("wbs_type"), "Agriculture")
          ) {
            return getWaterStructureStyle(feature);
          }
          return null;
        });

        mapRef.current.addLayer(assetsLayerRefs[2].current);

        if (shouldDiscoverLulcYears) {
          MainStore.setLulcYears(availableLulcYears);
          MainStore.setLulcYearIdx(initialLulcIdx);
        } else if (initialLulcIdx !== useMainStore.getState().lulcYearIdx) {
          MainStore.setLulcYearIdx(initialLulcIdx);
        }

        LayersStore.setAdminBoundary(true);
        LayersStore.setLULCLayer(Boolean(initialLulcLayer));
        LayersStore.setWorkAgri(true);

        if (
          !layerCollection
            .getArray()
            .some((layer) => layer === ClartLayerRef.current)
        ) {
          LayersStore.setCLARTLayer(false);
        }

        // Wait for all layers to finish loading their data
        await Promise.allSettled(loadingPromises);
      } catch (error) {
        console.error("Error loading agriculture layers:", error);
        // Optionally show error toast/notification to user
      } finally {
        // Hide loader when everything is done
        setIsLoading(false);
      }
    } else if (currentScreen === "Livelihood") {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      mapRef.current.addLayer(assetsLayerRefs[0].current);
      mapRef.current.addLayer(LivelihoodRefs[0].current);
    } else if (currentScreen === "Agrohorticulture") {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      // Fetch Site Suitability raster layer if not already loaded
      if (AgrohorticulureRefs[0].current === null) {
        const SiteSuitabilityLayer = await getImageLayer(
          "plantation",
          `${districtName}_${blockName}_site_suitability_raster`,
          true,
          "site_suitability",
        );
        SiteSuitabilityLayer.setOpacity(0.6);
        AgrohorticulureRefs[0].current = SiteSuitabilityLayer;
      }

      // Fetch Terrain Cutout Mask layer (darkens areas where terrain is NOT 4, 5, 6, 7)
      if (AgrohorticulureRefs[1].current === null) {
        const MaskedLayer = await getMaskedSiteSuitabilityLayer(
          districtName,
          blockName,
        );
        AgrohorticulureRefs[1].current = MaskedLayer;
      }

      // Add site suitability layer first (at bottom)
      if (AgrohorticulureRefs[0].current !== null) {
        mapRef.current.addLayer(AgrohorticulureRefs[0].current);
      }

      // Add the mask layer on top by default (filters to terrain values 4, 5, 6, 7)
      if (AgrohorticulureRefs[1].current !== null) {
        mapRef.current.addLayer(AgrohorticulureRefs[1].current);
      }

      // Set mask state to true (mask is active by default)
      MainStore.setIsAgrohorticultureMaskActive(true);

      if (AgrohorticulureWorksRef.current === null && currentPlan) {
        const agroWorksLayer = await getVectorLayers(
          "works",
          `agrohorticulture_${currentPlan.plan_id}_${districtName}_${blockName}`,
          true,
          true,
        );
        agroWorksLayer.setStyle(function (feature) {
          return new Style({
            image: new Icon({ src: agrohorticultureTreeIcon, scale: 0.8 }),
            text: new Text({
              text: feature.values_.work_type ?? "",
              font: "13px sans-serif",
              textAlign: "center",
              fill: new Fill({ color: "#111" }),
              stroke: new Stroke({ color: "#fff", width: 3 }),
              overflow: true,
              offsetY: 22,
            }),
          });
        });
        AgrohorticulureWorksRef.current = agroWorksLayer;
      }

      mapRef.current.addLayer(assetsLayerRefs[0].current);

      if (AgrohorticulureWorksRef.current !== null) {
        mapRef.current.addLayer(AgrohorticulureWorksRef.current);
      }
    } else if (currentScreen === "ForestRestoration") {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      // Fetch Overall Tree Health raster layer if not already loaded
      if (ForestRestorationRefs[0].current === null) {
        const layerName = `overall_change_raster_${districtName}_${blockName}`;
        const OverallTreeHealthLayer = await getImageLayer(
          "tree_overall_raster",
          layerName,
          true,
          "",
          getForestRestorationSld(`tree_overall_raster:${layerName}`),
        );
        OverallTreeHealthLayer.setOpacity(0.6);
        ForestRestorationRefs[0].current = OverallTreeHealthLayer;
      }

      if (ForestRestorationRefs[0].current !== null) {
        mapRef.current.addLayer(ForestRestorationRefs[0].current);
      }
    }
    setIsLoading(false);
  };

  const updateLulcLayer = async () => {
    const {
      currentScreen: activeScreen,
      currentStep: activeStep,
      lulcYears,
      lulcYearIdx,
    } = useMainStore.getState();

    if (
      activeScreen !== "Agriculture" ||
      activeStep !== 0 ||
      mapRef.current === null
    ) {
      return;
    }

    const yearKey = lulcYears[lulcYearIdx]?.key;
    if (!yearKey) {
      return;
    }

    const requestId = ++latestLulcRequestRef.current;

    if (!lulcLayersMapRef.current[yearKey]) {
      const lulcLayer = await getImageLayer(
        "LULC_level_3",
        `LULC_${yearKey}_${districtName}_${blockName}_level_3`,
        true,
        "lulc_level_3_style",
      );
      if (requestId !== latestLulcRequestRef.current) return;
      lulcLayer.setOpacity(0.6);
      lulcLayersMapRef.current[yearKey] = lulcLayer;
    }

    if (requestId !== latestLulcRequestRef.current) return;

    const targetLayer = lulcLayersMapRef.current[yearKey];
    const layerCollection = mapRef.current.getLayers();
    const layersArray = layerCollection.getArray();

    const activeLulcLayers = Object.values(lulcLayersMapRef.current).filter(
      (layer) => layer && layersArray.includes(layer),
    );
    if (
      activeLulcLayers.length === 1 &&
      activeLulcLayers[0] === targetLayer
    ) {
      return;
    }

    let insertIndex = -1;
    activeLulcLayers.forEach((layer) => {
      const idx = layerCollection.getArray().indexOf(layer);
      if (idx !== -1) {
        if (insertIndex === -1) insertIndex = idx;
        mapRef.current.removeLayer(layer);
      }
    });

    if (insertIndex !== -1) {
      layerCollection.insertAt(insertIndex, targetLayer);
    } else {
      mapRef.current.addLayer(targetLayer);
    }
  };

  useEffect(() => {
    const initializeGPSLocation = async () => {
      if (!MainStore.isGPSClick) {
        return;
      }

      if (PositionFeatureRef.current === null && mapRef.current !== null) {
        const positionFeature = new Feature();
        const accuracyFeature = new Feature();
        const trailFeature = new Feature({
          geometry: new LineString([]),
        });

        trailFeature.setStyle(
          new Style({
            stroke: new Stroke({
              color: "rgba(30, 136, 229, 0.75)",
              width: 4,
              lineCap: "round",
              lineJoin: "round",
            }),
          }),
        );

        positionFeature.setStyle(
          new Style({
            image: new CircleStyle({
              radius: 8,
              fill: new Fill({ color: "#1a73e8" }),
              stroke: new Stroke({ color: "#ffffff", width: 3 }),
            }),
          }),
        );

        accuracyFeature.setStyle(
          new Style({
            fill: new Fill({ color: "rgba(26, 115, 232, 0.16)" }),
            stroke: new Stroke({
              color: "rgba(26, 115, 232, 0.35)",
              width: 1,
            }),
          }),
        );

        TrailFeatureRef.current = trailFeature;
        AccuracyFeatureRef.current = accuracyFeature;
        PositionFeatureRef.current = positionFeature;

        if (!GpsLayerRef.current) {
          let gpsLayer = new VectorLayer({
            map: mapRef.current,
            source: new VectorSource({
              features: [accuracyFeature, trailFeature, positionFeature],
            }),
            zIndex: 99,
          });
          GpsLayerRef.current = gpsLayer;
        }
      }

      if (mapRef.current === null) {
        return;
      }

      stopLiveGpsTracking();
      GpsTrailCoordsRef.current = [];

      const loadingToastId = toast.loading?.("Getting GPS location...");
      const firstLocation = await fetchLocationFromFlutter();

      if (loadingToastId) {
        toast.dismiss(loadingToastId);
      }

      if (firstLocation) {
        updateLiveGpsPosition(firstLocation.coords, firstLocation.accuracy, true);
        toast.success?.("Live GPS tracking started");

        GpsPollIntervalRef.current = window.setInterval(async () => {
          const nextLocation = await fetchLocationFromFlutter();
          if (nextLocation) {
            updateLiveGpsPosition(nextLocation.coords, nextLocation.accuracy);
          }
        }, 2500);

        return;
      }

      const firstBrowserLocation = await fetchLocationFromBrowser();
      if (firstBrowserLocation) {
        updateLiveGpsPosition(
          firstBrowserLocation.coords,
          firstBrowserLocation.accuracy,
          true,
        );
        toast.success?.("Live GPS tracking started");

        GpsPollIntervalRef.current = window.setInterval(async () => {
          const nextLocation = await fetchLocationFromBrowser();
          if (nextLocation) {
            updateLiveGpsPosition(nextLocation.coords, nextLocation.accuracy);
          }
        }, 2500);

        return;
      }

      if (!navigator.geolocation) {
        toast.error?.("GPS location is not available");
        return;
      }

      GpsWatchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          updateLiveGpsPosition(
            [position.coords.longitude, position.coords.latitude],
            position.coords.accuracy,
            GpsTrailCoordsRef.current.length === 0,
          );
        },
        (geoError) => {
          console.error("Browser geolocation error:", geoError);
          toast.error?.("Failed to get GPS location");
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        },
      );
    };

    initializeGPSLocation();

    return () => {
      stopLiveGpsTracking();

      if (GeolocationRef.current) {
        GeolocationRef.current.setTracking(false);
      }

      if (GpsLayerRef.current) {
        // mapRef.current.removeLayer(GpsLayerRef.current);
        GpsLayerRef.current.setMap(null);
        GpsLayerRef.current = null;
      }

      AccuracyFeatureRef.current = null;
      TrailFeatureRef.current = null;
      PositionFeatureRef.current = null;
    };
    // GPS tracking is intentionally keyed only to the button trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [MainStore.isGPSClick]);

  useEffect(() => {
    if (!mapRef.current) {
      initializeMap();
    }

    if (districtName && blockName && AdminLayerRef.current === null) {
      const view = mapRef.current.getView();
      view.cancelAnimations();
      fetchBoundaryAndZoom(districtName, blockName);
    }
  }, [blockName, districtName]);

  useEffect(() => {
    if (currentPlan !== null) {
      fetchResourcesLayers();
    }
  }, [currentPlan]);

  useEffect(() => {
    updateLayersOnStep();
  }, [currentStep]);

  useEffect(() => {
    updateLayersOnScreen();
  }, [currentScreen]);

  useEffect(() => {
    updateLulcLayer();
  }, [MainStore.lulcYearIdx, MainStore.lulcYears]);

  useEffect(() => {
    async function applyNregaStyle() {
      if (NregaWorkLayerRef.current !== null) {
        const nregaVectorSource = await NregaWorkLayerRef.current.getSource();
        mapRef.current.removeLayer(NregaWorkLayerRef.current);

        let nregaWebGlLayer = new WebGLVectorLayer({
          source: nregaVectorSource,
          style: MainStore.nregaStyle,
        });

        NregaWorkLayerRef.current = nregaWebGlLayer;
        mapRef.current.addLayer(nregaWebGlLayer);
      }
    }

    applyNregaStyle();
  }, [MainStore.nregaStyle]);

  useEffect(() => {
    if (MainStore.isSubmissionSuccess) {
      refreshResourceLayers();
      MainStore.setIsSubmissionSuccess(false);
    }
  }, [MainStore.isSubmissionSuccess]);

  // Handle Agrohorticulture Terrain Mask toggle - Add mask overlay on top
  useEffect(() => {
    // Debug logging
    console.log("Agrohorticulture Mask Effect:", {
      currentScreen,
      maskLayerExists: AgrohorticulureRefs[1].current !== null,
      isActive: MainStore.isAgrohorticultureMaskActive,
    });

    if (
      currentScreen !== "Agrohorticulture" ||
      AgrohorticulureRefs[1].current === null
    ) {
      return;
    }

    // Get the mask layer
    const maskLayer = AgrohorticulureRefs[1].current;

    // Show or hide the mask layer based on the toggle state
    if (MainStore.isAgrohorticultureMaskActive) {
      // Add mask layer if not already on map
      if (!mapRef.current.getLayers().getArray().includes(maskLayer)) {
        mapRef.current.addLayer(maskLayer);
        console.log("Added Agrohorticulture mask layer");
      }
    } else {
      // Remove mask layer if it's on the map
      if (mapRef.current.getLayers().getArray().includes(maskLayer)) {
        mapRef.current.removeLayer(maskLayer);
        console.log("Removed Agrohorticulture mask layer");
      }
    }
  }, [MainStore.isAgrohorticultureMaskActive, currentScreen]);

  useEffect(() => {
    if (groundwaterRefs[0].current !== null) {
      groundwaterRefs[0].current.setStyle(
        createGroundwaterMwsStyle(
          MainStore.selectWellDepthYear,
          clickedGwMwsIdRef.current,
        ),
      );
    }
  }, [MainStore.selectWellDepthYear]);

  useEffect(() => {
    if (mapRef.current === null) return;
    const layerCollection = mapRef.current.getLayers();
    if (
      currentStep > 0 &&
      MainStore.agriLayerToggle !== null &&
      MainStore.agriLayerToggle === "CLART"
    ) {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current &&
            layer !== MapMarkerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      mapRef.current.addLayer(ClartLayerRef.current);
      mapRef.current.addLayer(groundwaterRefs[1].current);
      mapRef.current.addLayer(assetsLayerRefs[2].current);
      mapRef.current.addLayer(AgriLayersRefs[2].current);
    }
    if (
      currentStep > 0 &&
      MainStore.agriLayerToggle !== null &&
      MainStore.agriLayerToggle === "Terrain"
    ) {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current &&
            layer !== MapMarkerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      mapRef.current.addLayer(TerrainLayerRef.current);
      mapRef.current.addLayer(groundwaterRefs[1].current);
      mapRef.current.addLayer(assetsLayerRefs[2].current);
      mapRef.current.addLayer(AgriLayersRefs[2].current);
    }
  }, [MainStore.agriLayerToggle]);

  useEffect(() => {
    if (mapRef.current === null) return;
    const layerCollection = mapRef.current.getLayers();
    if (
      currentStep > 0 &&
      MainStore.groudwaterLayerToggle !== null &&
      MainStore.groudwaterLayerToggle === "CLART"
    ) {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current &&
            layer !== MapMarkerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });
      mapRef.current.addLayer(ClartLayerRef.current);
      mapRef.current.addLayer(groundwaterRefs[1].current);
      mapRef.current.addLayer(groundwaterRefs[3].current);
      mapRef.current.addLayer(assetsLayerRefs[2].current);
    }
    if (
      currentStep > 0 &&
      MainStore.groudwaterLayerToggle !== null &&
      MainStore.groudwaterLayerToggle === "Terrain"
    ) {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current &&
            layer !== MapMarkerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      mapRef.current.addLayer(TerrainLayerRef.current);
      mapRef.current.addLayer(groundwaterRefs[1].current);
      mapRef.current.addLayer(groundwaterRefs[3].current);
      mapRef.current.addLayer(assetsLayerRefs[2].current);
    }
    if (
      currentStep > 0 &&
      MainStore.groudwaterLayerToggle !== null &&
      MainStore.groudwaterLayerToggle === "StreamOrder"
    ) {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current &&
            layer !== MapMarkerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      mapRef.current.addLayer(groundwaterRefs[4].current);
      mapRef.current.addLayer(groundwaterRefs[1].current);
      mapRef.current.addLayer(groundwaterRefs[3].current);
      mapRef.current.addLayer(assetsLayerRefs[2].current);
    }
    if (
      currentStep > 0 &&
      MainStore.groudwaterLayerToggle !== null &&
      MainStore.groudwaterLayerToggle === "NaturalDepression"
    ) {
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current &&
            layer !== MapMarkerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      mapRef.current.addLayer(groundwaterRefs[5].current);
      mapRef.current.addLayer(groundwaterRefs[1].current);
      mapRef.current.addLayer(groundwaterRefs[3].current);
      mapRef.current.addLayer(assetsLayerRefs[2].current);
    }
  }, [MainStore.groudwaterLayerToggle]);

  // Handle Forest Restoration layer toggle (CLART / Canopy Potential) after point selection
  useEffect(() => {
    const updateForestRestorationLayer = async () => {
      if (
        mapRef.current === null ||
        currentScreen !== "ForestRestoration" ||
        MainStore.forestRestorationLayerToggle === null
      ) {
        return;
      }

      const layerCollection = mapRef.current.getLayers();
      layerCollection
        .getArray()
        .slice()
        .forEach((layer) => {
          if (
            layer !== baseLayerRef.current &&
            layer !== AdminLayerRef.current &&
            layer !== MapMarkerRef.current
          ) {
            layerCollection.remove(layer);
          }
        });

      if (MainStore.forestRestorationLayerToggle === "CLART") {
        setIsLoading(true);
        if (ClartLayerRef.current === null) {
          const ClartLayer = await getImageLayer(
            "clart",
            `${districtName}_${blockName}_clart`,
            true,
            "",
          );
          ClartLayer.setOpacity(0.4);
          ClartLayerRef.current = ClartLayer;
        }
        if (ClartLayerRef.current !== null) {
          mapRef.current.addLayer(ClartLayerRef.current);
        }
        setIsLoading(false);
      }
      // CanopyPotential layer will be added here once configured
    };

    updateForestRestorationLayer();
  }, [MainStore.forestRestorationLayerToggle, currentScreen]);

  // useEffect(() => {
  //     if(mapRef.current === null) return;
  //     const layerCollection = mapRef.current.getLayers();

  //     if(MainStore.layerClicked !== null){
  //         if(MainStore.layerClicked === "AdminBoundary"){
  //                 if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === AdminLayerRef.current)){mapRef.current.addLayer(AdminLayerRef.current)}
  //                 else{mapRef.current.removeLayer(AdminLayerRef.current)}
  //         }
  //         else if(MainStore.layerClicked === "NregaLayer"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === NregaWorkLayerRef.current)){mapRef.current.addLayer(NregaWorkLayerRef.current)}
  //             else{mapRef.current.removeLayer(NregaWorkLayerRef.current)}
  //         }

  //         else if(MainStore.layerClicked === "WellDepth"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === groundwaterRefs[0].current)){mapRef.current.addLayer(groundwaterRefs[0].current)}
  //             else{mapRef.current.removeLayer(groundwaterRefs[0].current)}
  //         }
  //         else if(MainStore.layerClicked === "DrainageLayer"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === groundwaterRefs[1].current)){mapRef.current.addLayer(groundwaterRefs[1].current)}
  //             else{mapRef.current.removeLayer(groundwaterRefs[1].current)}
  //         }
  //         else if(MainStore.layerClicked === "SettlementLayer"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === assetsLayerRefs[0].current)){mapRef.current.addLayer(assetsLayerRefs[0].current)}
  //             else{mapRef.current.removeLayer(assetsLayerRefs[0].current)}
  //         }
  //         else if(MainStore.layerClicked === "WellLayer"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === assetsLayerRefs[1].current)){mapRef.current.addLayer(assetsLayerRefs[1].current)}
  //             else{mapRef.current.removeLayer(assetsLayerRefs[1].current)}
  //         }
  //         else if(MainStore.layerClicked === "WaterStructure"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === assetsLayerRefs[2].current)){mapRef.current.addLayer(assetsLayerRefs[2].current)}
  //             else{mapRef.current.removeLayer(assetsLayerRefs[2].current)}
  //         }
  //         else if(MainStore.layerClicked === "WorkAgri"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === AgriLayersRefs[2].current)){mapRef.current.addLayer(AgriLayersRefs[2].current)}
  //             else{mapRef.current.removeLayer(AgriLayersRefs[2].current)}
  //         }
  //         else if(MainStore.layerClicked === "WorkGroundwater"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === groundwaterRefs[3].current)){mapRef.current.addLayer(groundwaterRefs[3].current)}
  //             else{mapRef.current.removeLayer(groundwaterRefs[3].current)}
  //         }
  //         else if(MainStore.layerClicked === "Livelihood"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === LivelihoodRefs[0].current)){mapRef.current.addLayer(LivelihoodRefs[0].current)}
  //             else{mapRef.current.removeLayer(LivelihoodRefs[0].current)}
  //         }
  //         else if(MainStore.layerClicked === "CLARTLayer"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === ClartLayerRef.current)){mapRef.current.addLayer(ClartLayerRef.current)}
  //             else{mapRef.current.removeLayer(ClartLayerRef.current)}
  //         }
  //         else if(MainStore.layerClicked === "LULCLayer"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === LulcLayerRefs[MainStore.lulcYearIdx].current)){mapRef.current.addLayer(LulcLayerRefs[MainStore.lulcYearIdx].current)}
  //             else{mapRef.current.removeLayer(LulcLayerRefs[MainStore.lulcYearIdx].current)}
  //         }
  //         else if(MainStore.layerClicked === "TerrainLayer"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === TerrainLayerRef.current)){mapRef.current.addLayer(TerrainLayerRef.current)}
  //             else{mapRef.current.removeLayer(TerrainLayerRef.current)}
  //         }
  //         else if(MainStore.layerClicked === "NaturalDepressionLayer"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === groundwaterRefs[5].current)){mapRef.current.addLayer(groundwaterRefs[5].current)}
  //             else{mapRef.current.removeLayer(groundwaterRefs[5].current)}
  //         }
  //         else if(MainStore.layerClicked === "StreamOrderLayer"){
  //             if(LayersStore[MainStore.layerClicked] && !layerCollection.getArray().some(layer => layer === groundwaterRefs[4].current)){mapRef.current.addLayer(groundwaterRefs[4].current)}
  //             else{mapRef.current.removeLayer(groundwaterRefs[4].current)}
  //         }
  //     }

  // },[LayersStore])

  return (
    <div className="relative h-full w-full">
      {isLoading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-white/20 backdrop-blur-sm">
          <SquircleLoader
            size={48}
            strokeWidth={4}
            color="#2563eb"
            backgroundColor="rgba(255, 255, 255, 0.3)"
            speed={1500}
          />
        </div>
      )}
      <div className="h-full w-full" ref={mapElement} />
    </div>
  );
};

export default MapComponent;