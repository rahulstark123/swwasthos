import type { Metadata, Viewport } from "next";
import { Manrope, PT_Mono } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});


const ptMono = PT_Mono({
  variable: "--font-pt-mono",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "Swwasth OS | Clinical software for hospitals, clinics and every healthcare provider",
  icons: { icon: "/swwasth-logo.png", apple: "/swwasth-logo.png" },
  description:
    "Patient queues, digital prescriptions, billing and follow-ups for hospitals, polyclinics, clinics and every healthcare provider.",
  openGraph: {
    title: "Swwasth OS | Healthcare management software",
    description: "One simple platform for hospitals, polyclinics, clinics and every healthcare provider.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#123b35",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${ptMono.variable} h-full antialiased`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/google-font-display, @next/next/no-page-custom-font -- icon font: block avoids flashing ligature names; loaded once in the root layout */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined&icon_names=add,add_business,air,arrow_back,arrow_downward,arrow_forward,arrow_outward,arrow_upward,attach_file,auto_awesome,badge,bar_chart,block,bolt,calendar_add_on,calendar_clock,calendar_month,call,cancel,category,check,check_circle,chevron_left,chevron_right,close,computer,confirmation_number,credit_card,currency_rupee,dashboard,delete,directions_walk,download,draw,edit,edit_note,error,event_available,event_busy,event_repeat,expand_more,favorite,first_page,folder_open,folder_shared,forward_to_inbox,group,history,home,hourglass_top,how_to_reg,info,lab_profile,last_page,link,local_hospital,location_on,lock,logout,mail,manage_history,mark_chat_read,menu,monitor_heart,monitor_weight,monitoring,my_location,notifications,open_in_new,payments,pending_actions,person,person_add,person_off,prescriptions,price_check,print,public,qr_code_2,radio_button_unchecked,radiology,receipt_long,replay,save,schedule,search,settings,share,shield,smartphone,send,stethoscope,storefront,support_agent,table_view,tablet_android,thermostat,timeline,translate,trending_down,trending_flat,trending_up,unfold_more,upload,upload_file,verified,videocam,visibility,visibility_off,warning&display=block"
        />
      </head>
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
