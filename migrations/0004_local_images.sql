-- Repoint listing images from Unsplash URLs to the locally-hosted
-- property/flyer images in public/images/properties/ (copied from the
-- former Express app's uploads/ folder). Source mapping mirrors data/db.json.
UPDATE properties SET data = json_set(data, '$.images',
  json('["/images/properties/property1.png","/images/properties/property2.png","/images/properties/property3.png"]'))
  WHERE id = 'p1';
UPDATE properties SET data = json_set(data, '$.images',
  json('["/images/properties/property4.png","/images/properties/property5.png","/images/properties/property6.png"]'))
  WHERE id = 'p2';
UPDATE properties SET data = json_set(data, '$.images',
  json('["/images/properties/property7.png","/images/properties/property8.png","/images/properties/property9.png"]'))
  WHERE id = 'p3';
UPDATE properties SET data = json_set(data, '$.images',
  json('["/images/properties/property2.png","/images/properties/property3.png","/images/properties/property4.png"]'))
  WHERE id = 'p4';
UPDATE properties SET data = json_set(data, '$.images',
  json('["/images/properties/property5.png","/images/properties/property6.png","/images/properties/property7.png"]'))
  WHERE id = 'p5';
UPDATE properties SET data = json_set(data, '$.images',
  json('["/images/properties/property8.png","/images/properties/property9.png","/images/properties/property1.png"]'))
  WHERE id = 'p6';
