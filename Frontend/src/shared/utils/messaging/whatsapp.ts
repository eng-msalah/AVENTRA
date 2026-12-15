import type {
  Airline,
  Booking,
  Currency,
  CurrencyCode,
  Excursion,
  ExcursionProvider,
  Flight,
  Inquiry,
  MessageTemplate,
  Transfer,
  WhatsAppRecipient,
} from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import type { Language } from '@/shared/i18n/types';
import { formatDate, formatMoney, localizeDigits } from '@/shared/utils/format';
import { getExcursionTrips } from '@/shared/utils/finance/excursionTrips';
import { REMINDER_DEFAULT_BODY } from '@/shared/utils/messaging/reminderMessage';

/**
 * Free WhatsApp messaging helpers built on the public
 * `api.whatsapp.com/send/?phone=…&type=phone_number&app_absent=0` deep-link
 * method. No WhatsApp Business API, no browser automation — each link just
 * opens WhatsApp with a pre-filled message that the user reviews and sends
 * manually. This is the only free, ToS-safe way to message from this app.
 */

export interface WhatsAppDeps {
  base: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
  /** Active UI language — drives Arabic-Indic digits and Arabic template bodies. */
  lang: Language;
}

/** All countries — dialling code + display label (sorted by region). */
export const COUNTRY_CODES: { id: string; code: string; label: string }[] = [
  // ── Africa ──
  { id: 'DZ', code: '+213', label: 'Algeria (+213)' },
  { id: 'AO', code: '+244', label: 'Angola (+244)' },
  { id: 'BJ', code: '+229', label: 'Benin (+229)' },
  { id: 'BW', code: '+267', label: 'Botswana (+267)' },
  { id: 'BF', code: '+226', label: 'Burkina Faso (+226)' },
  { id: 'BI', code: '+257', label: 'Burundi (+257)' },
  { id: 'CM', code: '+237', label: 'Cameroon (+237)' },
  { id: 'CF', code: '+236', label: 'Central African Republic (+236)' },
  { id: 'TD', code: '+235', label: 'Chad (+235)' },
  { id: 'KM', code: '+269', label: 'Comoros (+269)' },
  { id: 'CG', code: '+242', label: 'Congo (Brazzaville) (+242)' },
  { id: 'CD', code: '+243', label: 'Congo (Kinshasa) (+243)' },
  { id: 'CI', code: '+225', label: "Côte d'Ivoire (+225)" },
  { id: 'DJ', code: '+253', label: 'Djibouti (+253)' },
  { id: 'EG', code: '+20',  label: 'Egypt (+20)' },
  { id: 'GQ', code: '+240', label: 'Equatorial Guinea (+240)' },
  { id: 'ER', code: '+291', label: 'Eritrea (+291)' },
  { id: 'SZ', code: '+268', label: 'Eswatini (+268)' },
  { id: 'ET', code: '+251', label: 'Ethiopia (+251)' },
  { id: 'GA', code: '+241', label: 'Gabon (+241)' },
  { id: 'GM', code: '+220', label: 'Gambia (+220)' },
  { id: 'GH', code: '+233', label: 'Ghana (+233)' },
  { id: 'GN', code: '+224', label: 'Guinea (+224)' },
  { id: 'GW', code: '+245', label: 'Guinea-Bissau (+245)' },
  { id: 'KE', code: '+254', label: 'Kenya (+254)' },
  { id: 'LS', code: '+266', label: 'Lesotho (+266)' },
  { id: 'LR', code: '+231', label: 'Liberia (+231)' },
  { id: 'LY', code: '+218', label: 'Libya (+218)' },
  { id: 'MG', code: '+261', label: 'Madagascar (+261)' },
  { id: 'MW', code: '+265', label: 'Malawi (+265)' },
  { id: 'ML', code: '+223', label: 'Mali (+223)' },
  { id: 'MR', code: '+222', label: 'Mauritania (+222)' },
  { id: 'MU', code: '+230', label: 'Mauritius (+230)' },
  { id: 'MA', code: '+212', label: 'Morocco (+212)' },
  { id: 'MZ', code: '+258', label: 'Mozambique (+258)' },
  { id: 'NA', code: '+264', label: 'Namibia (+264)' },
  { id: 'NE', code: '+227', label: 'Niger (+227)' },
  { id: 'NG', code: '+234', label: 'Nigeria (+234)' },
  { id: 'RW', code: '+250', label: 'Rwanda (+250)' },
  { id: 'ST', code: '+239', label: 'São Tomé and Príncipe (+239)' },
  { id: 'SN', code: '+221', label: 'Senegal (+221)' },
  { id: 'SC', code: '+248', label: 'Seychelles (+248)' },
  { id: 'SL', code: '+232', label: 'Sierra Leone (+232)' },
  { id: 'SO', code: '+252', label: 'Somalia (+252)' },
  { id: 'ZA', code: '+27',  label: 'South Africa (+27)' },
  { id: 'SS', code: '+211', label: 'South Sudan (+211)' },
  { id: 'SD', code: '+249', label: 'Sudan (+249)' },
  { id: 'TZ', code: '+255', label: 'Tanzania (+255)' },
  { id: 'TG', code: '+228', label: 'Togo (+228)' },
  { id: 'TN', code: '+216', label: 'Tunisia (+216)' },
  { id: 'UG', code: '+256', label: 'Uganda (+256)' },
  { id: 'ZM', code: '+260', label: 'Zambia (+260)' },
  { id: 'ZW', code: '+263', label: 'Zimbabwe (+263)' },
  // ── Asia ──
  { id: 'AF', code: '+93',  label: 'Afghanistan (+93)' },
  { id: 'AM', code: '+374', label: 'Armenia (+374)' },
  { id: 'AZ', code: '+994', label: 'Azerbaijan (+994)' },
  { id: 'BH', code: '+973', label: 'Bahrain (+973)' },
  { id: 'BD', code: '+880', label: 'Bangladesh (+880)' },
  { id: 'BT', code: '+975', label: 'Bhutan (+975)' },
  { id: 'BN', code: '+673', label: 'Brunei (+673)' },
  { id: 'KH', code: '+855', label: 'Cambodia (+855)' },
  { id: 'CN', code: '+86',  label: 'China (+86)' },
  { id: 'CY', code: '+357', label: 'Cyprus (+357)' },
  { id: 'GE', code: '+995', label: 'Georgia (+995)' },
  { id: 'HK', code: '+852', label: 'Hong Kong (+852)' },
  { id: 'IN', code: '+91',  label: 'India (+91)' },
  { id: 'ID', code: '+62',  label: 'Indonesia (+62)' },
  { id: 'IR', code: '+98',  label: 'Iran (+98)' },
  { id: 'IQ', code: '+964', label: 'Iraq (+964)' },
  { id: 'IL', code: '+972', label: 'Arab (+48)' },
  { id: 'JP', code: '+81',  label: 'Japan (+81)' },
  { id: 'JO', code: '+962', label: 'Jordan (+962)' },
  { id: 'KZ', code: '+7',   label: 'Kazakhstan (+7)' },
  { id: 'KW', code: '+965', label: 'Kuwait (+965)' },
  { id: 'KG', code: '+996', label: 'Kyrgyzstan (+996)' },
  { id: 'LA', code: '+856', label: 'Laos (+856)' },
  { id: 'LB', code: '+961', label: 'Lebanon (+961)' },
  { id: 'MO', code: '+853', label: 'Macau (+853)' },
  { id: 'MY', code: '+60',  label: 'Malaysia (+60)' },
  { id: 'MV', code: '+960', label: 'Maldives (+960)' },
  { id: 'MN', code: '+976', label: 'Mongolia (+976)' },
  { id: 'MM', code: '+95',  label: 'Myanmar (+95)' },
  { id: 'NP', code: '+977', label: 'Nepal (+977)' },
  { id: 'KP', code: '+850', label: 'North Korea (+850)' },
  { id: 'OM', code: '+968', label: 'Oman (+968)' },
  { id: 'PK', code: '+92',  label: 'Pakistan (+92)' },
  { id: 'PS', code: '+970', label: 'Palestine (+970)' },
  { id: 'PH', code: '+63',  label: 'Philippines (+63)' },
  { id: 'QA', code: '+974', label: 'Qatar (+974)' },
  { id: 'SA', code: '+966', label: 'Saudi Arabia (+966)' },
  { id: 'SG', code: '+65',  label: 'Singapore (+65)' },
  { id: 'KR', code: '+82',  label: 'South Korea (+82)' },
  { id: 'LK', code: '+94',  label: 'Sri Lanka (+94)' },
  { id: 'SY', code: '+963', label: 'Syria (+963)' },
  { id: 'TW', code: '+886', label: 'Taiwan (+886)' },
  { id: 'TJ', code: '+992', label: 'Tajikistan (+992)' },
  { id: 'TH', code: '+66',  label: 'Thailand (+66)' },
  { id: 'TL', code: '+670', label: 'Timor-Leste (+670)' },
  { id: 'TR', code: '+90',  label: 'Turkey (+90)' },
  { id: 'TM', code: '+993', label: 'Turkmenistan (+993)' },
  { id: 'AE', code: '+971', label: 'UAE (+971)' },
  { id: 'UZ', code: '+998', label: 'Uzbekistan (+998)' },
  { id: 'VN', code: '+84',  label: 'Vietnam (+84)' },
  { id: 'YE', code: '+967', label: 'Yemen (+967)' },
  // ── Europe ──
  { id: 'AL', code: '+355', label: 'Albania (+355)' },
  { id: 'AD', code: '+376', label: 'Andorra (+376)' },
  { id: 'AT', code: '+43',  label: 'Austria (+43)' },
  { id: 'BY', code: '+375', label: 'Belarus (+375)' },
  { id: 'BE', code: '+32',  label: 'Belgium (+32)' },
  { id: 'BA', code: '+387', label: 'Bosnia and Herzegovina (+387)' },
  { id: 'BG', code: '+359', label: 'Bulgaria (+359)' },
  { id: 'HR', code: '+385', label: 'Croatia (+385)' },
  { id: 'CZ', code: '+420', label: 'Czech Republic (+420)' },
  { id: 'DK', code: '+45',  label: 'Denmark (+45)' },
  { id: 'EE', code: '+372', label: 'Estonia (+372)' },
  { id: 'FI', code: '+358', label: 'Finland (+358)' },
  { id: 'FR', code: '+33',  label: 'France (+33)' },
  { id: 'DE', code: '+49',  label: 'Germany (+49)' },
  { id: 'GR', code: '+30',  label: 'Greece (+30)' },
  { id: 'HU', code: '+36',  label: 'Hungary (+36)' },
  { id: 'IS', code: '+354', label: 'Iceland (+354)' },
  { id: 'IE', code: '+353', label: 'Ireland (+353)' },
  { id: 'IT', code: '+39',  label: 'Italy (+39)' },
  { id: 'XK', code: '+383', label: 'Kosovo (+383)' },
  { id: 'LV', code: '+371', label: 'Latvia (+371)' },
  { id: 'LI', code: '+423', label: 'Liechtenstein (+423)' },
  { id: 'LT', code: '+370', label: 'Lithuania (+370)' },
  { id: 'LU', code: '+352', label: 'Luxembourg (+352)' },
  { id: 'MT', code: '+356', label: 'Malta (+356)' },
  { id: 'MD', code: '+373', label: 'Moldova (+373)' },
  { id: 'MC', code: '+377', label: 'Monaco (+377)' },
  { id: 'ME', code: '+382', label: 'Montenegro (+382)' },
  { id: 'NL', code: '+31',  label: 'Netherlands (+31)' },
  { id: 'MK', code: '+389', label: 'North Macedonia (+389)' },
  { id: 'NO', code: '+47',  label: 'Norway (+47)' },
  { id: 'PL', code: '+48',  label: 'Poland (+48)' },
  { id: 'PT', code: '+351', label: 'Portugal (+351)' },
  { id: 'RO', code: '+40',  label: 'Romania (+40)' },
  { id: 'RU', code: '+7',   label: 'Russia (+7)' },
  { id: 'SM', code: '+378', label: 'San Marino (+378)' },
  { id: 'RS', code: '+381', label: 'Serbia (+381)' },
  { id: 'SK', code: '+421', label: 'Slovakia (+421)' },
  { id: 'SI', code: '+386', label: 'Slovenia (+386)' },
  { id: 'ES', code: '+34',  label: 'Spain (+34)' },
  { id: 'SE', code: '+46',  label: 'Sweden (+46)' },
  { id: 'CH', code: '+41',  label: 'Switzerland (+41)' },
  { id: 'UA', code: '+380', label: 'Ukraine (+380)' },
  { id: 'GB', code: '+44',  label: 'United Kingdom (+44)' },
  { id: 'VA', code: '+379', label: 'Vatican City (+379)' },
  // ── Americas ──
  { id: 'AG', code: '+1',   label: 'Antigua and Barbuda (+1)' },
  { id: 'AR', code: '+54',  label: 'Argentina (+54)' },
  { id: 'BS', code: '+1',   label: 'Bahamas (+1)' },
  { id: 'BB', code: '+1',   label: 'Barbados (+1)' },
  { id: 'BZ', code: '+501', label: 'Belize (+501)' },
  { id: 'BO', code: '+591', label: 'Bolivia (+591)' },
  { id: 'BR', code: '+55',  label: 'Brazil (+55)' },
  { id: 'CA', code: '+1',   label: 'Canada (+1)' },
  { id: 'CL', code: '+56',  label: 'Chile (+56)' },
  { id: 'CO', code: '+57',  label: 'Colombia (+57)' },
  { id: 'CR', code: '+506', label: 'Costa Rica (+506)' },
  { id: 'CU', code: '+53',  label: 'Cuba (+53)' },
  { id: 'DM', code: '+1',   label: 'Dominica (+1)' },
  { id: 'DO', code: '+1',   label: 'Dominican Republic (+1)' },
  { id: 'EC', code: '+593', label: 'Ecuador (+593)' },
  { id: 'SV', code: '+503', label: 'El Salvador (+503)' },
  { id: 'GD', code: '+1',   label: 'Grenada (+1)' },
  { id: 'GT', code: '+502', label: 'Guatemala (+502)' },
  { id: 'GY', code: '+592', label: 'Guyana (+592)' },
  { id: 'HT', code: '+509', label: 'Haiti (+509)' },
  { id: 'HN', code: '+504', label: 'Honduras (+504)' },
  { id: 'JM', code: '+1',   label: 'Jamaica (+1)' },
  { id: 'MX', code: '+52',  label: 'Mexico (+52)' },
  { id: 'NI', code: '+505', label: 'Nicaragua (+505)' },
  { id: 'PA', code: '+507', label: 'Panama (+507)' },
  { id: 'PY', code: '+595', label: 'Paraguay (+595)' },
  { id: 'PE', code: '+51',  label: 'Peru (+51)' },
  { id: 'KN', code: '+1',   label: 'Saint Kitts and Nevis (+1)' },
  { id: 'LC', code: '+1',   label: 'Saint Lucia (+1)' },
  { id: 'VC', code: '+1',   label: 'Saint Vincent and the Grenadines (+1)' },
  { id: 'SR', code: '+597', label: 'Suriname (+597)' },
  { id: 'TT', code: '+1',   label: 'Trinidad and Tobago (+1)' },
  { id: 'US', code: '+1',   label: 'United States (+1)' },
  { id: 'UY', code: '+598', label: 'Uruguay (+598)' },
  { id: 'VE', code: '+58',  label: 'Venezuela (+58)' },
  // ── Oceania ──
  { id: 'AU', code: '+61',  label: 'Australia (+61)' },
  { id: 'FJ', code: '+679', label: 'Fiji (+679)' },
  { id: 'KI', code: '+686', label: 'Kiribati (+686)' },
  { id: 'MH', code: '+692', label: 'Marshall Islands (+692)' },
  { id: 'FM', code: '+691', label: 'Micronesia (+691)' },
  { id: 'NR', code: '+674', label: 'Nauru (+674)' },
  { id: 'NZ', code: '+64',  label: 'New Zealand (+64)' },
  { id: 'PW', code: '+680', label: 'Palau (+680)' },
  { id: 'PG', code: '+675', label: 'Papua New Guinea (+675)' },
  { id: 'WS', code: '+685', label: 'Samoa (+685)' },
  { id: 'SB', code: '+677', label: 'Solomon Islands (+677)' },
  { id: 'TO', code: '+676', label: 'Tonga (+676)' },
  { id: 'TV', code: '+688', label: 'Tuvalu (+688)' },
  { id: 'VU', code: '+678', label: 'Vanuatu (+678)' },
];

/** Placeholder variables available in Booking templates. */
export const BOOKING_PLACEHOLDERS = [
  'clientName',
  'hotelName',
  'hotelBookingNo',
  'roomType',
  'checkInDate',
  'checkOutDate',
  'totalAmount',
  'amountPaid',
  'remainingAmount',
  'bookingNumber',
] as const;

/** Placeholder variables available in Transfer templates. */
export const TRANSFER_PLACEHOLDERS = [
  'clientName',
  'fromLocation',
  'toLocation',
  'serviceDate',
  'carType',
  'price',
  'transferNumber',
] as const;

/** Placeholder variables available in Excursion templates. */
export const EXCURSION_PLACEHOLDERS = [
  'clientName',
  'tripType',
  'tripDate',
  'tripTime',
  'trips',
  'guests',
  'price',
  'remainingAmount',
  'excursionNumber',
  'providerName',
] as const;

/** Placeholder variables available in Flight templates. */
export const FLIGHT_PLACEHOLDERS = [
  'clientName',
  'airlineName',
  'route',
  'departureDate',
  'departureTime',
  'flightCode',
  'pnr',
  'passengers',
  'price',
  'remainingAmount',
  'flightNumber',
] as const;

/**
 * Placeholder variables available in the Check-in Reminder template.
 *
 * Granular values are localized per language (Arabic-Indic digits, Arabic
 * date/money formatting) and are what the shipped default reminder body is
 * built from; the rich fragments (`headline`, `details`, `paymentSummary`,
 * `roomsSummary`, `signature`, …) carry pre-composed sentences for custom
 * templates.
 */
export const REMINDER_PLACEHOLDERS = [
  'clientName',
  'hotelName',
  'checkInDate',
  'bookingNumber',
  'hotelRef',
  'rooms',
  'guests',
  'nights',
  'totalAmount',
  'paidAmount',
  'dueAmount',
  'currency',
  'headline',
  'details',
  'paymentSummary',
  'roomsSummary',
  'guestsSummary',
  'nightsSummary',
  'agent',
  'closing',
  'signature',
] as const;

/**
 * Expected local-number length (digits only, without country-code prefix)
 * for each supported country.  Keep in sync with `COUNTRY_CODES` above.
 * Defaults to 10 when a code is not listed here.
 */
export const LOCAL_LENGTH: Record<string, number> = {
  // ── Africa ──
  '213':  9,  // Algeria
  '244':  9,  // Angola
  '229':  8,  // Benin
  '267':  7,  // Botswana
  '226':  8,  // Burkina Faso
  '257':  8,  // Burundi
  '237':  9,  // Cameroon
  '236':  8,  // Central African Republic
  '235':  8,  // Chad
  '269':  7,  // Comoros
  '242':  9,  // Congo (Brazzaville)
  '243':  9,  // Congo (Kinshasa)
  '225': 10,  // Côte d'Ivoire
  '253':  8,  // Djibouti
  '20':  10,  // Egypt            – 0XX XXXX XXXX
  '240':  9,  // Equatorial Guinea
  '291':  7,  // Eritrea
  '268':  8,  // Eswatini
  '251':  9,  // Ethiopia
  '241':  9,  // Gabon
  '220':  7,  // Gambia
  '233':  9,  // Ghana
  '224':  9,  // Guinea
  '245':  7,  // Guinea-Bissau
  '254':  9,  // Kenya
  '266':  8,  // Lesotho
  '231':  8,  // Liberia
  '218':  9,  // Libya
  '261':  9,  // Madagascar
  '265':  9,  // Malawi
  '223':  8,  // Mali
  '222':  8,  // Mauritania
  '230':  7,  // Mauritius
  '212':  9,  // Morocco
  '258':  9,  // Mozambique
  '264':  9,  // Namibia
  '227':  8,  // Niger
  '234': 10,  // Nigeria
  '250':  9,  // Rwanda
  '239':  7,  // São Tomé and Príncipe
  '221':  9,  // Senegal
  '248':  7,  // Seychelles
  '232':  8,  // Sierra Leone
  '252':  9,  // Somalia
  '27':   9,  // South Africa
  '211':  9,  // South Sudan
  '249':  9,  // Sudan
  '255':  9,  // Tanzania
  '228':  8,  // Togo
  '216':  8,  // Tunisia
  '256':  9,  // Uganda
  '260':  9,  // Zambia
  '263':  9,  // Zimbabwe
  // ── Asia ──
  '93':   9,  // Afghanistan
  '374':  8,  // Armenia
  '994':  9,  // Azerbaijan
  '973':  8,  // Bahrain
  '880': 10,  // Bangladesh
  '975':  7,  // Bhutan
  '673':  7,  // Brunei
  '855':  9,  // Cambodia
  '86':  11,  // China
  '357':  8,  // Cyprus
  '995':  9,  // Georgia
  '852':  8,  // Hong Kong
  '91':  10,  // India
  '62':  10,  // Indonesia
  '98':  10,  // Iran
  '964': 10,  // Iraq
  '972':  9,  // Arab
  '81':  10,  // Japan
  '962':  9,  // Jordan
  '7':   10,  // Kazakhstan / Russia
  '965':  8,  // Kuwait
  '996':  9,  // Kyrgyzstan
  '856':  9,  // Laos
  '961':  8,  // Lebanon
  '853':  8,  // Macau
  '60':   9,  // Malaysia
  '960':  7,  // Maldives
  '976':  8,  // Mongolia
  '95':   9,  // Myanmar
  '977': 10,  // Nepal
  '850':  9,  // North Korea
  '968':  8,  // Oman
  '92':  10,  // Pakistan
  '970':  9,  // Palestine
  '63':  10,  // Philippines
  '974':  8,  // Qatar
  '966':  9,  // Saudi Arabia
  '65':   8,  // Singapore
  '82':  10,  // South Korea
  '94':   9,  // Sri Lanka
  '963':  9,  // Syria
  '886':  9,  // Taiwan
  '992':  9,  // Tajikistan
  '66':   9,  // Thailand
  '670':  7,  // Timor-Leste
  '90':  10,  // Turkey
  '993':  8,  // Turkmenistan
  '971':  9,  // UAE
  '998':  9,  // Uzbekistan
  '84':  10,  // Vietnam
  '967':  9,  // Yemen
  // ── Europe ──
  '355':  8,  // Albania
  '376':  6,  // Andorra
  '43':  10,  // Austria
  '375':  9,  // Belarus
  '32':   9,  // Belgium
  '387':  8,  // Bosnia and Herzegovina
  '359':  8,  // Bulgaria
  '385':  9,  // Croatia
  '420':  9,  // Czech Republic
  '45':   8,  // Denmark
  '372':  7,  // Estonia
  '358': 10,  // Finland
  '33':   9,  // France
  '49':  10,  // Germany
  '30':  10,  // Greece
  '36':   9,  // Hungary
  '354':  7,  // Iceland
  '353':  9,  // Ireland
  '39':  10,  // Italy
  '383':  8,  // Kosovo
  '371':  8,  // Latvia
  '423':  7,  // Liechtenstein
  '370':  8,  // Lithuania
  '352':  8,  // Luxembourg
  '356':  8,  // Malta
  '373':  8,  // Moldova
  '377':  8,  // Monaco
  '382':  8,  // Montenegro
  '31':   9,  // Netherlands
  '389':  8,  // North Macedonia
  '47':   8,  // Norway
  '48':   9,  // Poland
  '351':  9,  // Portugal
  '40':   9,  // Romania
  '378':  8,  // San Marino
  '381':  8,  // Serbia
  '421':  9,  // Slovakia
  '386':  8,  // Slovenia
  '34':   9,  // Spain
  '46':   9,  // Sweden
  '41':   9,  // Switzerland
  '380':  9,  // Ukraine
  '44':  10,  // United Kingdom
  '379':  8,  // Vatican City
  // ── Americas ──
  '54':  10,  // Argentina
  '501':  7,  // Belize
  '591':  8,  // Bolivia
  '55':  11,  // Brazil
  '56':   9,  // Chile
  '57':  10,  // Colombia
  '506':  8,  // Costa Rica
  '53':   8,  // Cuba
  '593':  9,  // Ecuador
  '503':  8,  // El Salvador
  '502':  8,  // Guatemala
  '592':  7,  // Guyana
  '509':  8,  // Haiti
  '504':  8,  // Honduras
  '52':  10,  // Mexico
  '505':  8,  // Nicaragua
  '507':  8,  // Panama
  '595':  9,  // Paraguay
  '51':   9,  // Peru
  '597':  7,  // Suriname
  '598':  8,  // Uruguay
  '58':  10,  // Venezuela
  // ── Oceania ──
  '61':   9,  // Australia
  '679':  7,  // Fiji
  '686':  7,  // Kiribati
  '692':  7,  // Marshall Islands
  '691':  7,  // Micronesia
  '674':  7,  // Nauru
  '64':   9,  // New Zealand
  '680':  7,  // Palau
  '675':  7,  // Papua New Guinea
  '685':  7,  // Samoa
  '677':  7,  // Solomon Islands
  '676':  7,  // Tonga
  '688':  6,  // Tuvalu
  '678':  7,  // Vanuatu
};

/**
 * Normalizes a free-form phone number into the international digits WhatsApp
 * needs (no leading +).  Strips spaces / dashes / parens first, then applies
 * country-code detection in this order:
 *
 *  1. Already starts with the country code AND total length matches → as-is.
 *  2. Starts with "0" (local format with leading zero) → strip 0, prepend code.
 *     Also handles the "0CODE…" redundancy (e.g. "020-…").
 *  3. Local number without leading zero (matches expected local length) → prepend code.
 *  4. Anything else → best-effort with a console warning.
 *
 * Returns null when `defaultCountryCode` is empty/missing — callers should
 * disable WhatsApp actions for that record.
 */
export function normalizePhoneForWhatsApp(
  phone: string | null | undefined,
  defaultCountryCode: string | null | undefined,
): string | null {
  if (!phone) return null;
  if (!defaultCountryCode) return null;

  // 1. Strip every non-digit character
  let digits = phone.replace(/\D/g, '');
  if (!digits) return null;

  // 2. Strip the "00" international dialling prefix if present
  if (digits.startsWith('00')) digits = digits.slice(2);

  const code = defaultCountryCode.replace(/\D/g, '');
  if (!code) return null;

  const localLen = LOCAL_LENGTH[code] ?? 10;
  const totalLen = code.length + localLen;

  // 2a. Already has country code + correct total length → use as-is
  if (digits.startsWith(code) && digits.length === totalLen) {
    return digits;
  }

  // 2b. Leading zero (local format: "01001234567" → strip 0, prepend code)
  if (digits.startsWith('0')) {
    const noZero = digits.slice(1);
    if (noZero.length === localLen) return code + noZero;
    // Edge: "020…" redundant leading zero before the country code
    if (noZero.startsWith(code) && noZero.length === totalLen) return noZero;
  }

  // 2c. Local number without leading zero ("1001234567" → prepend code)
  if (digits.length === localLen) return code + digits;

  // 2d. Unrecognised format → best-effort with a warning
  console.warn(`[whatsapp] Unusual phone "${phone}" → using "${code}${digits}"`);
  return code + digits;
}

/** Builds a WhatsApp deep link with a pre-filled, URL-encoded message. */
export function buildWhatsAppLink(phone: string, message: string): string {
  return `https://api.whatsapp.com/send/?phone=${phone}&text=${encodeURIComponent(message)}&type=phone_number&app_absent=0`;
}

/**
 * Replaces every {placeholder} in the template with the given value map.
 * Unknown placeholders are replaced with an empty string.
 */
export function fillTemplate(
  templateText: string,
  data: Record<string, string>,
): string {
  return templateText.replace(/\{(\w+)\}/g, (_, key: string) => data[key] ?? '');
}

function fmt(
  amount: number,
  code: CurrencyCode,
  deps: WhatsAppDeps,
): string {
  return localizeDigits(formatMoney(amount, code, deps.currencies), deps.lang);
}

function fdate(iso: string | null | undefined, deps: WhatsAppDeps): string {
  return localizeDigits(formatDate(iso), deps.lang);
}

/** Builds the placeholder map + normalized phone for a booking. */
export function buildBookingRecipient(
  booking: Booking,
  deps: WhatsAppDeps,
): WhatsAppRecipient {
  const remaining = Math.max(0, booking.totalAmount - booking.amountPaid);
  return {
    id: booking._id,
    kind: 'booking',
    clientName: booking.clientName,
    phone: normalizePhoneForWhatsApp(booking.clientPhone, booking.clientDefaultCountryCode),
    rawPhone: booking.clientPhone ?? '',
    referenceNumber: booking.bookingNumber,
    data: {
      clientName: booking.clientName,
      hotelName: booking.hotelName,
      hotelBookingNo: booking.hotelBookingNo ?? '',
      roomType: booking.roomType ?? '',
      checkInDate: fdate(booking.checkIn, deps),
      checkOutDate: fdate(booking.checkOut, deps),
      totalAmount: fmt(booking.totalAmount, booking.totalCurrency, deps),
      amountPaid: fmt(booking.amountPaid, booking.totalCurrency, deps),
      remainingAmount: fmt(remaining, booking.totalCurrency, deps),
      bookingNumber: booking.bookingNumber ?? '',
      currency: booking.totalCurrency,
    },
  };
}

/** Builds the placeholder map + normalized phone for a transfer. */
export function buildTransferRecipient(
  transfer: Transfer,
  deps: WhatsAppDeps,
): WhatsAppRecipient {
  return {
    id: transfer._id,
    kind: 'transfer',
    clientName: transfer.clientName,
    phone: normalizePhoneForWhatsApp(transfer.clientPhone, transfer.clientDefaultCountryCode),
    rawPhone: transfer.clientPhone ?? '',
    referenceNumber: transfer.transferNumber,
    data: {
      clientName: transfer.clientName,
      fromLocation: transfer.from,
      toLocation: transfer.to,
      serviceDate: fdate(transfer.date, deps),
      carType: transfer.carType,
      price: fmt(transfer.price, transfer.currency, deps),
      transferNumber: transfer.transferNumber ?? '',
      currency: transfer.currency,
    },
  };
}

/** Builds the placeholder map + normalized phone for an excursion. */
export function buildExcursionRecipient(
  excursion: Excursion,
  provider: ExcursionProvider | undefined,
  deps: WhatsAppDeps,
): WhatsAppRecipient {
  const remaining = Math.max(
    0,
    excursion.clientPrice - (excursion.amountPaid ?? 0),
  );
  const trips = getExcursionTrips(excursion);
  return {
    id: excursion._id,
    kind: 'excursion',
    clientName: excursion.clientName,
    phone: normalizePhoneForWhatsApp(excursion.clientPhone, excursion.clientDefaultCountryCode),
    rawPhone: excursion.clientPhone ?? '',
    referenceNumber: excursion.excursionNumber,
    data: {
      clientName: excursion.clientName,
      tripType: trips[0]?.tripType ?? '',
      tripDate: trips[0]?.tripDate ? fdate(trips[0].tripDate, deps) : '',
      tripTime: trips[0]?.tripTime ?? '',
      trips: trips
        .map(
          (tr) =>
            [tr.tripType, fdate(tr.tripDate, deps), tr.tripTime || '']
              .filter(Boolean)
              .join(' · '),
        )
        .join('\n'),
      guests: localizeDigits(excursion.guests, deps.lang),
      price: fmt(excursion.clientPrice, excursion.clientCurrency, deps),
      remainingAmount: fmt(remaining, excursion.clientCurrency, deps),
      excursionNumber: excursion.excursionNumber ?? '',
      providerName: provider?.providerName ?? '',
      currency: excursion.clientCurrency,
    },
  };
}

/** Builds the placeholder map + normalized phone for an inquiry. */
export function buildInquiryRecipient(
  inquiry: Inquiry,
  deps: WhatsAppDeps,
): WhatsAppRecipient {
  return {
    id: inquiry._id,
    kind: 'inquiry',
    clientName: inquiry.clientName,
    phone: normalizePhoneForWhatsApp(inquiry.clientPhone, inquiry.clientDefaultCountryCode),
    rawPhone: inquiry.clientPhone ?? '',
    data: {
      clientName: inquiry.clientName,
      inquiryType:
        inquiry.inquiryType === 'hotel'
          ? 'Hotel'
          : inquiry.inquiryType === 'transfer'
            ? 'Transfer'
            : inquiry.inquiryType === 'excursion'
              ? 'Excursion'
              : inquiry.inquiryType === 'flight'
                ? 'Flight'
                : '',
      checkInDate: fdate(inquiry.desiredCheckIn, deps),
      checkOutDate: fdate(inquiry.desiredCheckOut, deps),
      numberOfGuests:
        inquiry.numberOfGuests != null
          ? localizeDigits(String(inquiry.numberOfGuests), deps.lang)
          : '',
      numberOfRooms:
        inquiry.numberOfRooms != null
          ? localizeDigits(String(inquiry.numberOfRooms), deps.lang)
          : '',
      notes: inquiry.notes ?? '',
    },
  };
}

/** Builds the placeholder map + normalized phone for a flight. */
export function buildFlightRecipient(
  flight: Flight,
  airline: Airline | undefined,
  deps: WhatsAppDeps,
): WhatsAppRecipient {
  const remaining = Math.max(0, flight.clientPrice - (flight.amountPaid ?? 0));
  return {
    id: flight._id,
    kind: 'flight',
    clientName: flight.clientName,
    phone: normalizePhoneForWhatsApp(flight.clientPhone, flight.clientDefaultCountryCode),
    rawPhone: flight.clientPhone ?? '',
    referenceNumber: flight.flightNumber,
    data: {
      clientName: flight.clientName,
      airlineName: airline?.airlineName ?? '',
      route: `${flight.from} → ${flight.to}`,
      departureDate: fdate(flight.departureDate, deps),
      departureTime: flight.departureTime,
      flightCode: flight.flightCode ?? '',
      pnr: flight.pnr ?? '',
      passengers: localizeDigits(flight.passengers, deps.lang),
      price: fmt(flight.clientPrice, flight.clientCurrency, deps),
      remainingAmount: fmt(remaining, flight.clientCurrency, deps),
      flightNumber: flight.flightNumber ?? '',
      currency: flight.clientCurrency,
    },
  };
}

/** Starter templates shipped on a fresh install. Users can edit or delete them. */
export const DEFAULT_MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    id: 'tpl-payment-reminder',
    name: 'Payment Reminder',
    kind: 'booking',
    message:
      'Hello {clientName}, this is a friendly reminder from Silver Tours that the remaining balance for your booking {bookingNumber} at {hotelName} is {remainingAmount}. Please let us know if you have any questions. Thank you!',
    messageAr:
      'مرحباً {clientName}، تذكير ودي من سيلفر تورز بأن المبلغ المتبقي على حجزك رقم {bookingNumber} في {hotelName} هو {remainingAmount}. لَو كان لديك أي استفسار، يسعدنا الرد عليك. شكراً لك!',
  },
  {
    id: 'tpl-booking-confirmation',
    name: 'Booking Confirmation',
    kind: 'booking',
    message:
      'Dear {clientName}, your booking at {hotelName} is confirmed. Check-in: {checkInDate} — Check-out: {checkOutDate}. Total: {totalAmount}. We look forward to welcoming you!',
    messageAr:
      'عزيزي {clientName}، تم تأكيد حجزك في {hotelName}. الوصول: {checkInDate} — المغادرة: {checkOutDate}. الإجمالي: {totalAmount}. نتطلع إلى استقبالك!',
  },
  {
    id: 'tpl-thank-you',
    name: 'Thank You',
    kind: 'both',
    message:
      'Dear {clientName}, thank you for choosing Silver Tours. It was a pleasure serving you, and we look forward to seeing you again soon!',
    messageAr:
      'عزيزي {clientName}، شكراً لاختيارك سيلفر تورز. سعدنا بخدمتك ونتطلع إلى رؤيتك مرة أخرى قريباً!',
  },
  {
    id: 'tpl-trip-reminder',
    name: 'Trip Reminder',
    kind: 'transfer',
    message:
      'Hello {clientName}, this is a reminder for your transfer on {serviceDate} ({fromLocation} → {toLocation}). Our driver will contact you before pickup. Have a great trip!',
    messageAr:
      'مرحباً {clientName}، تذكير بموعد النقل الخاص بك يوم {serviceDate} من {fromLocation} إلى {toLocation}. سيتواصل معك السائق قبل موعد التوصيل. استمتع برحلتك!',
  },
  {
    id: 'tpl-excursion-confirmation',
    name: 'Excursion Confirmation',
    kind: 'excursion',
    message:
      'Dear {clientName}, your {tripType} excursion on {tripDate} at {tripTime} is confirmed. We will meet you at your hotel before departure. Thank you for choosing Silver Tours!',
    messageAr:
      'عزيزي {clientName}، تم تأكيد رحلتك {tripType} يوم {tripDate} في تمام الساعة {tripTime}. سنلتقي بك في فندقك قبل الانطلاق. شكراً لاختيارك سيلفر تورز!',
  },
  {
    id: 'tpl-flight-confirmation',
    name: 'Flight Confirmation',
    kind: 'flight',
    message:
      'Dear {clientName}, your flight {flightCode} ({route}) on {departureDate} at {departureTime} is confirmed. PNR: {pnr}. Total: {price}. Thank you for choosing Silver Tours!',
    messageAr:
      'عزيزي {clientName}، تم تأكيد رحلتك {flightCode} ({route}) يوم {departureDate} في تمام الساعة {departureTime}. رقم الحجز: {pnr}. الإجمالي: {price}. شكراً لاختيارك سيلفر تورز!',
  },
  {
    // Editable check-in reminder. Shares the built-in default body, so its
    // rendered output is byte-identical to `buildReminderMessage` until the
    // user edits it in the dashboard (Settings → WhatsApp → Templates).
    id: 'reminder-default',
    name: 'Check-in Reminder',
    kind: 'reminder',
    message: REMINDER_DEFAULT_BODY.en,
    messageAr: REMINDER_DEFAULT_BODY.ar,
  },
  {
    // Client-facing check-in reminder, addressed to the guest. Kind 'booking'
    // so it appears in the WhatsApp send modal for booking/client recipients.
    id: 'tpl-client-checkin-reminder',
    name: 'Client Check-in Reminder',
    kind: 'booking',
    message:
      'Dear {clientName}, this is a friendly reminder about your upcoming check-in at {hotelName} on {checkInDate}.\n\n📋 Booking: {bookingNumber}\n🏨 Hotel Reference: {hotelBookingNo}\n🛏️ Accommodation: {roomType}\n📅 Check-out: {checkOutDate}\n\nWe look forward to welcoming you!\n\n— Silver Tours',
    messageAr:
      'عزيزي {clientName}، هذا تذكير ودي بموعد تسجيل الوصول في {hotelName} يوم {checkInDate}.\n\n📋 الحجز: {bookingNumber}\n🏨 مرجع الفندق: {hotelBookingNo}\n🛏️ الإقامة: {roomType}\n📅 المغادرة: {checkOutDate}\n\nنتطلع إلى استقبالك!\n\n— سيلفر تورز',
  },
];
