-- Repoint listing images from Unsplash URLs to the locally-hosted
-- property/flyer images in public/images/properties/ (copied from the
-- former Express app's uploads/ folder). Source mapping mirrors data/db.json.
UPDATE properties SET data = json_set(data, '$.images',
  json('["/images/properties/property1.webp","/images/properties/property2.webp","/images/properties/property3.webp"]'))
  WHERE id = 'p1';
UPDATE properties SET data = json_set(data, '$.images',
  json('["/images/properties/property4.webp","/images/properties/property5.webp","/images/properties/property6.webp"]'))
  WHERE id = 'p2';
UPDATE properties SET data = json_set(data, '$.images',
  json('["/images/properties/property7.webp","/images/properties/property8.webp","/images/properties/property9.webp"]'))
  WHERE id = 'p3';
UPDATE properties SET data = json_set(data, '$.images',
  json('["/images/properties/property2.webp","/images/properties/property3.webp","/images/properties/property4.webp"]'))
  WHERE id = 'p4';
UPDATE properties SET data = json_set(data, '$.images',
  json('["/images/properties/property5.webp","/images/properties/property6.webp","/images/properties/property7.webp"]'))
  WHERE id = 'p5';
UPDATE properties SET data = json_set(data, '$.images',
  json('["/images/properties/property8.webp","/images/properties/property9.webp","/images/properties/property1.webp"]'))
  WHERE id = 'p6';
