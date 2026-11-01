export type Branding = {
  lgaName: string;
  stateName: string;
  officeAddress: string;
  publicPhone: string;
  publicEmail: string;
  officeHours: string;
  chairmanName: string;
  chairmanTitle: string;
  chairmanBio: string;
  chairmanMessage: string;
  chairmanPortraitUrl: string | null;
  siteTagline: string;
  heroImageUrl: string;
  heroCaption: string;
};

export const SETTINGS_KEY = "branding";

export const DEFAULT_BRANDING: Branding = {
  lgaName: "Enugu East Local Government Area",
  stateName: "Enugu State",
  officeAddress: "Council Secretariat, Central Ward — demonstration address",
  publicPhone: "+234 000 000 0000",
  publicEmail: "info@demo.cevil.gov.ng",
  officeHours: "Monday – Friday, 8:00am – 4:00pm",
  chairmanName: "Hon. Beloved Dan",
  chairmanTitle: "Executive Chairman",
  chairmanBio:
    "Placeholder profile for demonstration only. Replace this biography with the Chairman's verified, approved profile before any public launch. The biography should cover public service history and current responsibilities as Chairman of the Local Government Council.",
  chairmanMessage:
    "Our administration is committed to open, accountable service delivery. This portal is where residents can follow development work, report community problems and hold us to the commitments we make.",
  chairmanPortraitUrl: null,
  siteTagline: "Open local government. Visible progress.",
  heroImageUrl:
    "https://images.pexels.com/photos/27771755/pexels-photo-27771755.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=900&w=1600",
  heroCaption:
    "A rural road works site in Nigeria. Replace with an approved photograph of a project in your area.",
};
