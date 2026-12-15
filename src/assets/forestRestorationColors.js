export const FOREST_RESTORATION_COLORS = [
    { quantity: -2, color: "#FF0000", label: "Deforestation", opacity: 1 },
    { quantity: -1, color: "#FFA500", label: "Degradation", opacity: 1 },
    { quantity: 0, color: "#FFFFFF", label: "No_Change", opacity: 0 },
    { quantity: 1, color: "#8AFF8A", label: "Improvement", opacity: 1 },
    { quantity: 2, color: "#007500", label: "Afforestation", opacity: 1 },
    { quantity: 3, color: "#DEE64C", label: "Partially_Degraded", opacity: 1 },
    { quantity: 4, color: "#DEE64C", label: "Partially_Degraded", opacity: 1 },
    { quantity: 5, color: "#000000", label: "Missing_Data", opacity: 1 },
];

// Raster SLD matching tree_overall_style with No_Change (0) transparent over the base map.
export const getForestRestorationSld = (layerName) => {
    const entries = FOREST_RESTORATION_COLORS.map(
        ({ quantity, color, label, opacity }) =>
            `<ColorMapEntry color="${color}" quantity="${quantity}" label="${label}" opacity="${opacity}"/>`,
    ).join("");

    return (
        `<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld">` +
        `<NamedLayer><Name>${layerName}</Name><UserStyle><FeatureTypeStyle><Rule>` +
        `<RasterSymbolizer><ColorMap type="values">${entries}</ColorMap></RasterSymbolizer>` +
        `</Rule></FeatureTypeStyle></UserStyle></NamedLayer></StyledLayerDescriptor>`
    );
};
