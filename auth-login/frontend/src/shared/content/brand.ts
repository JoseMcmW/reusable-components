/** Identity of the application: the only place to edit for name, side panel and logo. */
export const brand: { title: string; headline: string; tagline: string; logo: string; panelImage: string } = {
  /** Browser tab before a page sets its own title; also the name shown next to the logo. */
  title: 'Acceso',
  /** Side panel of the access pages. */
  headline: 'Tu próxima app empieza acá.',
  tagline: 'Un solo acceso, seguro y listo para usar.',
  /** Path of an image in frontend/public/, such as '/logo.svg'. Empty: no logo. */
  logo: '',
  /** Image of the side panel, below the tagline; a path like the one of the logo. It is decorative. Empty: none. */
  panelImage: '',
};
