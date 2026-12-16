(() => {
  const brandPrefix = 'World Class';
  const brandSuffix = 'Properties';
  const marketName = 'Kenya';
  const companyName = `${brandPrefix} ${brandSuffix} ${marketName}`;

  const config = Object.freeze({
    brandPrefix,
    brandSuffix,
    companyName,
    homeTitle: `${companyName} | Find Your Perfect Place`,
    propertyTitle: `Property Details | ${companyName}`,
    paymentPlanTitle: `Thika Grove Payment Plans | ${companyName}`,
    adminTitle: `Admin | ${companyName}`,
    homeDescription: `${companyName} - Find your perfect home. Browse houses, apartments, and land for sale or rent with trusted local experts.`,
    propertyDescription: `View property details at ${companyName}.`,
    paymentPlanDescription: `Explore flexible Thika Grove payment plans for eighth acre, quarter acre and commercial acre plots, including deposits and monthly installments.`,
    companyHomeLabel: `${companyName} home`,
    teamName: `${companyName} Team`,
    phoneDisplay: '0727 725 179',
    phoneHref: 'tel:+254727725179',
    email: 'stevanomirai@gmail.com',
    emailHref: 'mailto:stevanomirai@gmail.com',
    address: '120 Market Street, Suite 400, Austin, TX 78701',
    instagramUrl: 'https://www.instagram.com',
    facebookUrl: 'https://www.facebook.com/ThikaGrove',
    linkedinUrl: 'https://www.linkedin.com',
  });

  window.WCP_BRAND = config;

  document.querySelectorAll('[data-brand-text]').forEach((element) => {
    const value = config[element.dataset.brandText];
    if (value !== undefined) element.textContent = value;
  });

  document.querySelectorAll('[data-brand-title]').forEach((element) => {
    const value = config[element.dataset.brandTitle];
    if (value !== undefined) element.textContent = value;
  });

  document.querySelectorAll('[data-brand-href]').forEach((element) => {
    const value = config[element.dataset.brandHref];
    if (value !== undefined) element.setAttribute('href', value);
  });

  document.querySelectorAll('[data-brand-attribute]').forEach((element) => {
    const [attribute, key] = element.dataset.brandAttribute.split(':');
    const value = config[key];
    if (['data-href', 'cite', 'content', 'aria-label'].includes(attribute) && value !== undefined) {
      element.setAttribute(attribute, value);
    }
  });
})();
