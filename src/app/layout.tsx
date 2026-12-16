import type { Metadata, Viewport } from "next";
import { Instrument_Sans, JetBrains_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import { HOME_TITLE, PARENT_NAME, PARENT_URL, SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_URL } from "@/lib/site";
import { ToastProvider } from "@/components/toast";

const instrument = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
  display: "swap",
});

// Light serif for display headlines (Rasim Labs style guide). Body text stays in Instrument Sans.
const serif = Newsreader({
  variable: "--font-serif",
  weight: ["300", "400", "500"],
  subsets: ["latin"],
  display: "swap",
});

/**
 * Dark mode is class-based (.dark on <html>). Light is the default (Rasim Labs style guide); only a saved
 * choice of dark turns it on. Runs before first paint, so there is no flash.
 */
const themeScript = `(function(){try{if(localStorage.getItem('theme')==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`;

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: HOME_TITLE, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  applicationName: SITE_NAME,
  authors: [{ name: PARENT_NAME, url: PARENT_URL }],
  creator: PARENT_NAME,
  publisher: PARENT_NAME,
  category: "health",
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: SITE_NAME,
    title: HOME_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  // Paste the token from Google Search Console / Bing Webmaster Tools into these env vars to verify the site.
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } : undefined,
  },
};

export const viewport: Viewport = {
  themeColor: "#f9f9f7",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      className={`${instrument.variable} ${serif.variable} ${jetbrains.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/google-font-display, @next/next/no-page-custom-font -- icon font: block avoids flashing ligature names; loaded once in the root layout */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined&icon_names=add,add_business,air,apartment,apps,arrow_back,arrow_downward,arrow_forward,arrow_outward,arrow_upward,attach_file,auto_awesome,badge,bar_chart,biotech,block,bolt,calculate,calendar_add_on,calendar_clock,calendar_month,call,campaign,cancel,category,check,check_circle,chevron_left,chevron_right,close,computer,confirmation_number,credit_card,currency_rupee,dashboard,delete,directions_walk,download,draw,edit,edit_note,error,event_available,event_busy,event_repeat,expand_more,favorite,first_page,folder_open,folder_shared,forum,forward_to_inbox,group,help,history,home,hourglass_top,how_to_reg,inbox,info,lab_profile,last_page,link,local_hospital,location_on,lock,logout,mail,manage_history,mark_chat_read,medication,menu,menu_book,monitor_heart,monitor_weight,monitoring,mood,more_vert,my_location,new_releases,notifications,open_in_new,payments,pending_actions,person,person_add,person_off,prescriptions,price_check,print,public,qr_code_2,radio_button_unchecked,radiology,receipt_long,redeem,replay,save,schedule,science,search,send,settings,share,shield,smart_display,smartphone,stethoscope,storefront,support_agent,swap_horiz,table_view,tablet_android,thermostat,timeline,title,translate,trending_down,trending_flat,trending_up,unfold_more,upload,upload_file,verified,video_library,videocam,visibility,visibility_off,warning,water_drop,wifi_off&display=block"
        />
      </head>
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
