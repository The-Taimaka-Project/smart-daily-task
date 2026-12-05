/**
 * Choice value -> label for one select question, read from a form's XForm
 * XML (`GET .../forms/:id.xml`). The CSV export only has choice values
 * (e.g. "aishatu_shehu"), so this is where the display names come from.
 *
 * Handles the shapes pyxform produces:
 *  - choices in a secondary instance, `<instance id="list">` with items of
 *    `<name>` plus `<label>` or `<itextId>` (newer pyxform);
 *  - inline `<item>`s inside the `<select1>`, with `<value>` plus `<label>`
 *    or `<label ref="jr:itext('...')"/>` (older pyxform).
 */
function decodeXml(text: string): string {
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&")
    .trim();
}

function tag(block: string, name: string): string | null {
  const m = block.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? decodeXml(m[1]) : null;
}

/** itext id -> text, from the first translation (forms here have one language). */
function itextMap(xml: string): Map<string, string> {
  const map = new Map<string, string>();
  const translation = xml.match(/<translation\b[^>]*>([\s\S]*?)<\/translation>/);
  if (!translation) return map;
  for (const m of translation[1].matchAll(/<text id="([^"]+)">([\s\S]*?)<\/text>/g)) {
    // Prefer the plain-text <value> over e.g. <value form="image">.
    const value =
      m[2].match(/<value>([\s\S]*?)<\/value>/)?.[1] ?? m[2].match(/<value[^>]*>([\s\S]*?)<\/value>/)?.[1] ?? "";
    map.set(m[1], decodeXml(value));
  }
  return map;
}

function itemLabel(item: string, itext: Map<string, string>): string | null {
  const itextId = tag(item, "itextId");
  if (itextId) return itext.get(itextId) ?? null;
  const ref = item.match(/<label ref="jr:itext\('([^']+)'\)"\s*\/>/);
  if (ref) return itext.get(ref[1]) ?? null;
  return tag(item, "label");
}

export function parseXformChoices(xml: string, listName: string, fieldName: string): Map<string, string> {
  const itext = itextMap(xml);
  const choices = new Map<string, string>();

  const instance = xml.match(new RegExp(`<instance id="${listName}">([\\s\\S]*?)</instance>`));
  if (instance) {
    for (const m of instance[1].matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const value = tag(m[1], "name") ?? tag(m[1], "value");
      if (value) choices.set(value, itemLabel(m[1], itext) || value);
    }
    if (choices.size > 0) return choices;
  }

  const select = xml.match(new RegExp(`<select1 ref="[^"]*/${fieldName}"[^>]*>([\\s\\S]*?)</select1>`));
  if (select) {
    for (const m of select[1].matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const value = tag(m[1], "value");
      if (value) choices.set(value, itemLabel(m[1], itext) || value);
    }
  }
  return choices;
}
