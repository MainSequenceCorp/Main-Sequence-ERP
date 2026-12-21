import assert from "node:assert/strict";

// Canvas resolves computed color-mix() strings as well as RGB for WCAG luminance.
export async function appearance(locator) {
  return locator.evaluate(element => {
    const canvas = document.createElement("canvas").getContext("2d");
    function luminance(color) {
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b] = Array.from(canvas.getImageData(0, 0, 1, 1).data, byte => {
        const c = byte / 255;
        return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
      });
      return .2126 * r + .7152 * g + .0722 * b;
    }
    const ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    const style = getComputedStyle(element);
    const surface = luminance(style.getPropertyValue("--card"));
    const background = luminance(style.backgroundColor);
    const border = luminance(style.borderTopColor);
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = style.backgroundColor;
    canvas.fillRect(0, 0, 1, 1);
    return {
      opaque: canvas.getImageData(0, 0, 1, 1).data[3] === 255,
      size: parseFloat(style.fontSize), border: parseFloat(style.borderTopWidth),
      boundary: Math.min(ratio(border, background), ratio(border, surface)),
      text: ratio(luminance(style.color), background),
      fill: ratio(background, surface), underline: style.textDecorationLine.includes("underline"),
    };
  });
}

export async function checkAction(button) {
  const visual = await appearance(button);
  assert.ok(visual.opaque && visual.fill >= 3 && visual.text >= 4.5, "Action contrast " + JSON.stringify(visual));
}

export async function checkField(field) {
  const visual = await appearance(field);
  assert.ok(visual.border >= 1 && visual.boundary >= 3 && visual.text >= 4.5 && visual.size >= 14,
    "Field contrast " + JSON.stringify(visual));
}
