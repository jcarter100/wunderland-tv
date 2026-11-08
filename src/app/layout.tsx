import type { ReactNode } from 'react';

export const metadata = { title: 'WUNDERLAND TV' };

/** Only used by the 404 page; the app itself is served as a static shell by app/route.ts. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/assets/fonts/fonts.css" />
        <link rel="stylesheet" href="/css/style.css" />
      </head>
      <body style={{ display: 'block' }}>{children}</body>
    </html>
  );
}
