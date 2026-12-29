const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");

const css = read("rooms.css");
for (const [page, room] of Object.entries({
  index: "oracle", reading: "oracle", school: "university", deck: "arcana",
  journal: "journal", circle: "circle", archives: "archives"
})) {
  const html = read(page + ".html");
  assert.ok(html.includes('data-room="' + room + '"'), page);
  assert.ok(html.includes('href="rooms.css"'), page);
  if (page === "index" || page === "archives") assert.ok(html.includes('src="rooms.js"'));
}
for (const room of ["oracle","observatory","arcana","synastry","university",
                    "archives","editions","journal","circle","emporium"]) {
  const file = "assets/rooms/" + room + ".webp";
  assert.ok((room === "emporium" ? read("shop.css") : css).includes(file), room);
  const image = fs.readFileSync(path.join(__dirname, file));
  assert.equal(image.toString("ascii", 8, 12), "WEBP", file);
}
