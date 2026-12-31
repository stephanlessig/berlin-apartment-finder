// Which landlords the site reads, which it does not, and why. Shown on the About page.
// Checked by hand on the landlords' own pages. When a reader or a rule changes, change this list too.
export const CHECKED = '2026-12-31';

// Groups, in the order of the page
export const GROUPS = {
  read: ['Read automatically', 'Automatisch gelesen', 'New flats appear on the site by themselves.', 'Neue Wohnungen erscheinen von selbst auf der Seite.'],
  watch: ['Watched, nothing free when last checked', 'Beobachtet, zuletzt nichts frei', 'These pages said that no flat was free on the day of the check. The site looks every two hours and shows a notice as soon as that sentence is gone.', 'Diese Seiten meldeten am Prüftag, dass nichts frei ist. Die Seite schaut alle zwei Stunden nach und zeigt einen Hinweis, sobald dieser Satz verschwindet.'],
  rules: ['Not read: their terms rule it out', 'Nicht gelesen: laut Nutzungsregeln untersagt', 'Their published terms, or those of the portal their flats are on, exclude automated queries, electronic processing or building a database from their offers.', 'Ihre veröffentlichten Regeln oder die des Portals, auf dem ihre Wohnungen stehen, schließen automatisierte Abfragen, elektronische Verarbeitung oder den Aufbau einer Datenbank aus ihren Angeboten aus.'],
  tech: ['Not read: closed to programs', 'Nicht gelesen: für Programme gesperrt', 'No ban was found in their terms, or the terms could not be read. But the website itself keeps programs out, and this site does not work around that.', 'In ihren Regeln wurde kein Verbot gefunden, oder die Regeln waren nicht lesbar. Die Website selbst sperrt aber Programme aus, und diese Seite umgeht das nicht.'],
  unclear: ['Not read: page or rules unclear', 'Nicht gelesen: Seite oder Regeln unklar', 'This does not mean that they forbid it. The page or its rules could not be read or understood reliably, so they are left out to be safe.', 'Das heißt nicht, dass sie es verbieten. Seite oder Regeln ließen sich nicht verlässlich lesen oder deuten. Deshalb bleiben sie vorsichtshalber außen vor.'],
  nolist: ['Not read: no public list of flats', 'Nicht gelesen: keine öffentliche Wohnungsliste', 'There is nothing to read here. Their terms were not checked.', 'Hier gibt es nichts zu lesen. Ihre Regeln wurden nicht geprüft.'],
};

const IS24 = 'https://www.immobilienscout24.de/agb/verbraucher-agb.html';
const consent = ['Its terms require consent before photos and texts are reused, so the site only stores facts and links to the offer.', 'Laut den Regeln ist für die Übernahme von Fotos und Texten eine Zustimmung nötig. Die Seite speichert deshalb nur Eckdaten und verlinkt das Angebot.'];
const noban = ['No ban on automated reading found.', 'Kein Verbot automatisierten Lesens gefunden.'];
const bots = ['Its terms exclude automated queries by bots or scripts and building a database from its content.', 'Die Regeln schließen automatisierte Abfragen durch Bots oder Skripte und den Aufbau einer Datenbank aus den Inhalten aus.'];
const form = ['Only a request form, no list of free flats.', 'Nur ein Anfrageformular, keine Liste freier Wohnungen.'];
const members = ['Offers are only for members, behind a login or on request.', 'Angebote nur für Mitglieder, hinter einem Login oder auf Anfrage.'];
const plans = ['The page shows floor plans, not free flats.', 'Die Seite zeigt Grundrisse, keine freien Wohnungen.'];
const none = ['No page with free flats found.', 'Keine Seite mit freien Wohnungen gefunden.'];
const is24 = ['Its flats are offered on ImmoScout24, whose terms exclude automated queries.', 'Die Wohnungen stehen bei ImmoScout24. Dessen Regeln schließen automatisierte Abfragen aus.'];
const immomio = ['Flats are offered through the Immomio portal after registration.', 'Wohnungen werden nach Anmeldung über das Portal Immomio angeboten.'];
const full = ['No flat was free on the day of the check.', 'Am Prüftag war keine Wohnung frei.'];

/* n name, u page with the flats, g group, w why [en, de], r [link to the rule, type],
   e what is collected: facts, address, photos, description (y yes, r not allowed without consent, n not on the page),
   a alert: [kind, link, filterable, note]. Kinds: mail, feed, match (you leave your wishes, the landlord sends offers), news (general newsletter only),
   no (none found on the page), open (could not be confirmed) */
const O = (g, t, n, u, w, a, x) => ({ g, t, n, u, w, a, ...x });
const terms = u => ({ r: [u, 'terms'] }), robots = u => ({ r: [u, 'robots'] });
const watched = (n, u, a = ['no']) => O('watch', 'coop', n, u, full, a);

export const SOURCES = [
  O('read', 'state', 'Gewobag', 'https://www.gewobag.de/fuer-mietinteressentinnen/mietangebote/', noban, ['mail', 'https://www.gewobag.de/fuer-mietinteressentinnen/mietangebote/?open-suchagent-form=create-form', true, ['Built from your search filter, sent at once.', 'Entsteht aus deinem Suchfilter, kommt sofort.']], { e: 'yyyy', m: 20, ...terms('https://www.gewobag.de/impressum/') }),
  O('read', 'priv', 'Adler Group', 'https://www.adler-group.com/suche/wohnung', noban, ['no'], { e: 'yyyy', m: 30, ...terms('https://www.adler-group.com/rechtliche-hinweise') }),
  O('read', 'priv', 'Grand City Property', 'https://www.grandcityproperty.de/mieten/wohnungssuche/wohnung-berlin', noban, ['news'], { e: 'yyyy', m: 60, ...terms('https://www.grandcityproperty.de/impressum') }),
  O('read', 'priv', 'Covivio', 'https://www.covivio.immo/wohnen/immobilie-finden/', consent, ['no'], { e: 'yyrr', m: 30, ...terms('https://www.covivio.immo/rechtliche-hinweise/') }),
  O('read', 'coop', 'Charlottenburger Baugenossenschaft', 'https://charlotte1907.de/wohnungsangebote/woechentliche-angebote', ['Flats for members only. The page has no description, only a floor plan as a PDF.', 'Wohnungen nur für Mitglieder. Die Seite hat keine Beschreibung, nur einen Grundriss als PDF.'], ['match', 'https://charlotte1907.de/wohnungsangebote/woechentliche-angebote', true, ['For members only.', 'Nur für Mitglieder.']], { e: 'yyyn', m: 60, ...terms('https://charlotte1907.de/impressum') }),
  O('read', 'coop', 'WBG Friedrichshain', 'https://wgf.berlin/services/wohnung-finden/', consent, ['no'], { e: 'yyrr', m: 60, ...terms('https://wgf.berlin/impressum/') }),
  O('read', 'coop', 'WBG Amtsfeld', 'https://www.wbg-amtsfeld.de/wohnungsangebote/', consent, ['no'], { e: 'yyrr', m: 60, ...terms('https://www.wbg-amtsfeld.de/impressum/') }),

  watched('ABG Paradies', 'https://abg-paradies.de/wohnungsangebote/'),
  watched('Berlin Brandenburgische WBG', 'https://www.bbwbg.de/wohnungssuche/'),
  watched('BG IDEAL', 'https://bg-ideal.de/bg-wohnen/mietangebote/'),
  watched('BWV Köpenick', 'https://www.bwv-zk.de/wohnen-bauen/vermietungsangebote.html'),
  watched('Erste Marzahner WG', 'https://www.emwg-eg.de/wohnungsangebote/'),
  watched('EWG Berlin-Pankow', 'https://www.ewg-pankow.de/wohnen/'),
  watched('FriedrichsHeim', 'https://www.friedrichsheim-eg.de/category/wohnungsangebote-fuer-alle/', ['feed', 'https://www.friedrichsheim-eg.de/category/wohnungsangebote-fuer-alle/feed/', false, ['Needs a feed reader.', 'Braucht einen Feed-Reader.']]),
  watched('Märkische Scholle', 'https://www.maerkische-scholle.de/wohnungsangebote.html'),
  watched('Vaterländischer Bauverein', 'https://www.vbveg.de/wohnungs-gewerbe-angebote.html'),
  watched('WBG Bremer Höhe', 'https://www.bremer-hoehe.de/'),
  watched('WBG DPF', 'https://www.dpfonline.de/interessenten/angebote/'),
  watched('WBG Groß-Berlin', 'https://www.wbg-berlin.de/index.php/wohnungsangebote'),
  watched('WBG Hellersdorfer Kiez', 'https://www.hellersdorfer-kiez.de/wohnen/wohnungsangebote/'),
  watched('WBG Luisenstadt', 'https://luisenstadteg.de/haeuser/vermietung/'),
  watched('WBG NEUES BERLIN', 'https://www.neues-berlin.de/wohnen/wohnungsangebote'),
  watched('WBG Wilhelmsruh', 'https://www.wbg-wilhelmsruh.de/wohnungen/freie-wohnungen/'),
  watched('WBV Neukölln', 'https://www.wbv-neukoelln.de/aktuelles/wohnungsangebote.html'),
  watched('WG Altglienicke', 'https://www.wg-altglienicke.de/angebote/wohnungen'),
  watched('WG Nord Ost 77', 'https://nordost77.de/wohnungsangebote/'),
  watched('WG Solidarität', 'https://wg-solidaritaet.de/wohnen/mietangebote/'),
  watched('WG Treptower Park', 'https://www.berliner-genossenschaft.de/angebote/aktuelle-angebote/', ['news']),

  O('rules', 'state', 'degewo', 'https://www.degewo.de/immosuche', bots, ['mail', 'https://www.degewo.de/immosuche/suche-abonnieren', null, ['Can arrive with a delay.', 'Kann verzögert ankommen.']], terms('https://www.degewo.de/rechtliche-hinweise')),
  O('rules', 'state', 'Gesobau', 'https://www.gesobau.de/mieten/wohnungssuche/', bots, ['match', 'https://tenant.immomio.com/de/auth/register/propertyLocation', true, ['Search profile at Immomio, needs an account.', 'Suchprofil bei Immomio, braucht ein Konto.']], terms('https://www.gesobau.de/impressum/')),
  O('rules', 'state', 'Stadt und Land', 'https://stadtundland.de/wohnungssuche', bots, ['open'], terms('https://stadtundland.de/impressum')),
  O('rules', 'state', 'WBM', 'https://www.wbm.de/wohnungen-berlin/angebote/', bots, ['match', 'https://www.wbm.de/wohnungen-berlin/interesse-anmelden/', true, ['You register your interest. How offers are sent is not stated.', 'Du meldest dein Interesse an. Wie Angebote kommen, steht dort nicht.']], terms('https://www.wbm.de/impressum/')),
  O('rules', 'state', 'berlinovo', 'https://www.berlinovo.de/de/wohnen/mieter/wohnungssuche', ['Its terms do not allow content to be processed or copied with electronic systems without written permission. They do not mention bots, so this is a cautious reading.', 'Die Regeln erlauben es nicht, Inhalte ohne schriftliche Genehmigung mit elektronischen Systemen zu verarbeiten oder zu vervielfältigen. Bots nennen sie nicht, das ist also vorsichtig ausgelegt.'], ['no'], terms('https://www.berlinovo.de/de/impressum/cd25')),
  O('rules', 'portal', 'inberlinwohnen.de', 'https://inberlinwohnen.de/wohnungsfinder/', ['Joint portal of the state-owned landlords. Its terms (§ 7) exclude building your own database from it. They do not mention bots.', 'Gemeinsames Portal der landeseigenen Vermieter. Die Nutzungsbedingungen (§ 7) schließen den Aufbau einer eigenen Datenbank aus. Bots nennen sie nicht.'], ['open', 'https://www.inberlinwohnen.de/der-persoenliche-wohnungsfinder', true, ['You can save a filtered search with an account. No email alert is mentioned.', 'Mit Konto lässt sich eine gefilterte Suche speichern. Eine E-Mail-Benachrichtigung wird nicht erwähnt.']], terms('https://www.inberlinwohnen.de/nutzungsbedingungen')),
  O('rules', 'portal', 'ImmoScout24', 'https://www.immobilienscout24.de/', ['Its terms (8.2 and 8.3) exclude automated queries and building your own database.', 'Die AGB (8.2 und 8.3) schließen automatisierte Abfragen und den Aufbau einer eigenen Datenbank aus.'], ['match', 'https://www.immobilienscout24.de/suchen-finden-einziehen/suche.html', true, ['Saved search with push message. Email is not mentioned there.', 'Gespeicherter Suchauftrag mit Push-Nachricht. E-Mail wird dort nicht erwähnt.']], terms(IS24)),
  O('rules', 'priv', 'Heimstaden', 'https://heimstaden.com/de/immobiliensuche/wohnung-berlin/', is24, ['news', 'https://heimstaden.com/de/newsletter/'], terms(IS24)),
  O('rules', 'coop', 'Grüne Mitte Hellersdorf', 'https://www.wohnungsgenossenschaft.de/wohnungssuche/', is24, ['open'], terms(IS24)),
  O('rules', 'coop', 'Neues Wohnen Hellersdorf', 'https://www.neues-wohnen-hellersdorf.de/freie-wohnungen/', is24, ['no'], terms(IS24)),
  O('rules', 'coop', 'Marzahner Tor', 'https://www.marzahner-tor.de/', is24, ['no'], terms(IS24)),

  O('tech', 'priv', 'Deutsche Wohnen', 'https://www.deutsche-wohnen.com/mieten/mietangebote', ['The list behind its search page refuses access from outside. Every hour the site checks the landlord’s public file of flat pages, which was empty on the day of the check.', 'Die Liste hinter der Suchseite verweigert den Zugriff von außen. Die Seite prüft stündlich die öffentliche Datei mit den Wohnungsseiten. Sie war am Prüftag leer.'], ['no'], terms('https://www.deutsche-wohnen.com/nutzungsbedingungen')),
  O('tech', 'priv', 'Vonovia', 'https://www.vonovia.de/zuhause-finden/immobilien', ['Same closed list as Deutsche Wohnen.', 'Dieselbe gesperrte Liste wie bei Deutsche Wohnen.'], ['no'], terms('https://www.vonovia.com/impressum')),
  O('tech', 'state', 'Howoge', 'https://www.howoge.de/immobiliensuche/wohnungssuche.html', ['Its robots.txt, the file with rules for programs, blocks the data behind the flat list.', 'Die robots.txt, die Datei mit Regeln für Programme, sperrt die Daten hinter der Wohnungsliste.'], ['open', 'https://play.google.com/store/apps/details?id=com.easysquare.live.howoge&hl=de', true, ['The app offers a search profile. Notifications are not mentioned.', 'Die App bietet ein Suchprofil. Benachrichtigungen werden nicht erwähnt.']], robots('https://www.howoge.de/robots.txt')),
  O('tech', 'coop', 'WGLi Lichtenberg', 'https://www.wgli.de/', ['The website refuses to be read by programs, so its terms could not be checked either.', 'Die Website lässt sich nicht von Programmen lesen. Deshalb konnten auch die Regeln nicht geprüft werden.'], ['open'], robots('https://www.wgli.de/robots.txt')),

  O('unclear', 'priv', 'TAG Wohnen', 'https://tag-wohnen.de/immosuche', ['Its robots.txt allows only certain searches, and those pages showed no flats that a program can read.', 'Die robots.txt erlaubt nur bestimmte Suchen, und auf diesen Seiten waren keine Wohnungen maschinell lesbar.'], ['open'], robots('https://tag-wohnen.de/robots.txt')),
  O('unclear', 'coop', 'Berliner BG von 1892', 'https://1892.de/wohnungssuche/', ['Flats are on an external portal whose rules could not be read.', 'Wohnungen stehen auf einem externen Portal, dessen Regeln nicht lesbar waren.'], ['open']),
  O('unclear', 'coop', 'Berolina', 'https://berolina.info/allgemein/wohnungssuche/', ['Flats are on an external portal whose rules could not be read.', 'Wohnungen stehen auf einem externen Portal, dessen Regeln nicht lesbar waren.'], ['open']),
  O('unclear', 'coop', 'Mariendorf-Lichtenrader BG', 'https://www.mlbaugenossen.de/angebote-mietobjekte/aktuelle-wohnangebote.html', ['Its legal notice reserves rights for data processing. Whether that covers reading offers is unclear.', 'Das Impressum behält sich Rechte bei der Datenverarbeitung vor. Ob das Lesen der Angebote gemeint ist, bleibt unklar.'], ['no'], terms('https://www.mlbaugenossen.de/impressum.html')),
  O('unclear', 'coop', 'Märkische Baugenossenschaft', '', ['The website could not be opened on the day of the check.', 'Die Website ließ sich am Prüftag nicht öffnen.'], ['open']),
  O('unclear', 'coop', 'Vaterland', '', ['The website could not be opened on the day of the check.', 'Die Website ließ sich am Prüftag nicht öffnen.'], ['open']),

  O('nolist', 'coop', 'Am Ostseeplatz', 'https://ostseeplatz.de/', none, ['no']),
  O('nolist', 'coop', 'bbg', 'https://bbg-eg.de/wohnungssuche/mein-wohnungswunsch/', form, ['open']),
  O('nolist', 'coop', 'Berliner Bär', 'https://berliner-baer-koepenick.de/wohnen/wohnungsanfrage/', form, ['open']),
  O('nolist', 'coop', 'BWV zu Berlin', 'https://www.bwv-berlin.de/wohnungsangebote.html', members, ['open']),
  O('nolist', 'coop', 'Daheim', 'https://www.siedlungsverein-daheim.de/', none, ['no']),
  O('nolist', 'coop', 'EVM', 'https://www.evmberlin.de/wohnungssuche/', form, ['open']),
  O('nolist', 'coop', 'Fortuna', 'https://www.fortuna-eg.de/wohnungsangebote/mietinformationen/', ['Requests by email only, no list of free flats.', 'Nur Anfragen per E-Mail, keine Liste freier Wohnungen.'], ['match', 'https://www.fortuna-eg.de/wohnungsangebote/mietinformationen/', null, ['You send your wishes by email and get a suitable offer when there is one.', 'Du schickst deine Wünsche per E-Mail und bekommst ein passendes Angebot, wenn es eines gibt.']]),
  O('nolist', 'coop', 'Freie Scholle', 'https://www.freiescholle.de/service/wohnungsangebote', members, ['open']),
  O('nolist', 'coop', 'Friedenshort', 'https://www.wg-friedenshort.de/ueber-uns/mitglied-werden/', none, ['no']),
  O('nolist', 'coop', 'Gartenstadt Staaken', 'https://www.gartenstadt-staaken.de/wohnungen/wohnungsangebote', members, ['open']),
  O('nolist', 'coop', 'GEWIWO', 'https://www.gewiwo.de/wohnungssuche/', form, ['match', 'https://www.gewiwo.de/wohnungssuche/', true, ['Offers come by email if you are shortlisted.', 'Angebote kommen per E-Mail, wenn du in die engere Wahl kommst.']]),
  O('nolist', 'coop', 'GeWoSüd', 'https://gewosued.net/mitglied-werden/wohnungssuche-fuer-nichtmitglieder/', form, ['open']),
  O('nolist', 'coop', 'horizont', 'https://www.horizont-eg.de/wohnen-leben/wohnungsangebote', plans, ['no']),
  O('nolist', 'coop', 'Humboldt-Universität', 'https://www.wbg-hub.de/wohnen/wohnungssuche/', immomio, ['match', 'https://www.wbg-hub.de/wohnen/wohnungssuche/', true, ['Search profile at Immomio, needs an account.', 'Suchprofil bei Immomio, braucht ein Konto.']]),
  O('nolist', 'coop', 'Johannisthal', 'https://wgjo.de/wohngebiete', none, ['no']),
  O('nolist', 'coop', 'Köpenick Nord', 'https://www.koepenick-nord.de/wohnungsangebote.html', ['The page has no list that can be read reliably.', 'Die Seite hat keine verlässlich lesbare Liste.'], ['no']),
  O('nolist', 'coop', 'Lankwitz', 'https://www.siedlung-lankwitz.de/mitgliedschaft.html', none, ['no']),
  O('nolist', 'coop', 'mAX', 'https://max-mv.de/wohnungen/', ['Flats go to a waiting list.', 'Wohnungen gehen über eine Warteliste.'], ['match', 'https://max-mv.de/wohnungen/', null, ['Waiting list, contact by email.', 'Warteliste, Kontakt per E-Mail.']]),
  O('nolist', 'coop', 'MERKUR', 'https://wg-merkur.de/interessenten/', none, ['no']),
  O('nolist', 'coop', 'Möckernkiez', 'https://www.moeckernkiez.de/quartier-moeckernkiez-wohnen-projekt/freie-wohnungen/', members, ['open']),
  O('nolist', 'coop', 'Mollstraße', 'https://www.mollgenossenschaft.de/', none, ['no']),
  O('nolist', 'coop', 'nordlicht', 'https://www.nordlicht-eg.de/wohnen-leben/wohnungsangebote', plans, ['no']),
  O('nolist', 'coop', 'Postheimstätte', 'https://www.xn--postheimsttte-kfb.de/wohnanlagen/freie-wohnungen/wohnungsanfrage/', form, ['open']),
  O('nolist', 'coop', 'Reinickes Hof', 'https://www.reinickes-hof.de/wohnungssuche/', form, ['match', 'https://www.reinickes-hof.de/wohnungssuche/', true, ['Suitable offers come by email.', 'Passende Angebote kommen per E-Mail.']]),
  O('nolist', 'coop', 'SelbstBau', 'https://selbstbau-eg.de/projekte/', none, ['no']),
  O('nolist', 'coop', 'Selbstbaugenossenschaft Berlin', 'https://selbstbaugenossenschaft.de/', none, ['no']),
  O('nolist', 'coop', 'Steglitz', 'https://gbst.de/wohnungssuche/', form, ['match', 'https://gbst.de/wohnungssuche/', true, ['The cooperative contacts you when a flat fits.', 'Die Genossenschaft meldet sich, wenn eine Wohnung passt.']]),
  O('nolist', 'coop', 'Treptow Nord', 'https://www.wbg-treptow-nord.de/', none, ['no']),
  O('nolist', 'coop', 'Treptow-Süd', 'https://www.wg-treptow-sued.de/wohnungen/', ['Not taking new members at the moment.', 'Nimmt zurzeit keine neuen Mitglieder auf.'], ['no']),
  O('nolist', 'coop', 'Unionplatz', 'https://www.muteg.de/die-genossenschaft/', none, ['no']),
  O('nolist', 'coop', 'Vineta 98', 'https://vineta98.de/', none, ['no']),
  O('nolist', 'coop', 'VORWÄRTS', 'https://www.wg-vorwaerts.de/leben-und-wohnen/', none, ['no']),
  O('nolist', 'coop', 'Weißensee', 'https://wg-weissensee.de/rund-ums-wohnen/mitgliedschaft/', none, ['no']),
  O('nolist', 'coop', 'Wendenschloß', 'https://wbg-wendenschloss.de/wohnungen/', plans, ['no']),
  O('nolist', 'coop', 'WG Neukölln', 'https://www.gwneukoelln.de/wohnungen/wohnungsangebote/', immomio, ['match', 'https://www.gwneukoelln.de/wohnungen/wohnungsangebote/', true, ['Search profile at Immomio, needs an account.', 'Suchprofil bei Immomio, braucht ein Konto.']]),
  O('nolist', 'coop', 'Wuhletal', 'https://www.wg-wuhletal.de/wohnungsangebote/', plans, ['open', 'https://www.wg-wuhletal.de/wohnungsangebote/', null, ['There is a form for people interested in a flat.', 'Es gibt ein Formular für Interessierte.']]),
  O('nolist', 'coop', 'Zentrum', 'https://www.wbg-zentrum.de/wohnen/wohnungsangebot-2/', ['Offers are on kleinanzeigen.de and immobilien.de, which this site does not read.', 'Angebote stehen bei kleinanzeigen.de und immobilien.de, die diese Seite nicht liest.'], ['no']),
];

const out = (href, t, c = '') => `<a href="${href.replace(/&/g, '&amp;')}" target="_blank" rel="noopener noreferrer"${c && ` class="${c}"`}>${t}</a>`;
const ico = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const MARK = { y: 'm5 13 4.500 4.500L19 7.500', r: 'M7 7l10 10M17 7 7 17', n: 'M6 12h12' };

export function overview(L) {
  const P = a => L(...a), short = P([['Details', 'Address', 'Photos', 'Description'], ['Eckdaten', 'Adresse', 'Fotos', 'Beschreibung']]);
  const mark = { y: L('collected', 'wird übernommen'), r: L('not collected, needs consent', 'nicht übernommen, Zustimmung nötig'), n: L('not on the landlord’s page', 'nicht auf der Seite des Vermieters') };
  const type = { state: L('State-owned', 'Landeseigen'), coop: L('Cooperative', 'Genossenschaft'), priv: L('Private company', 'Privates Unternehmen'), portal: L('Portal', 'Portal') };
  const kind = { mail: L('Email alert', 'E-Mail-Benachrichtigung'), feed: 'RSS-Feed', match: L('Leave your wishes, get offers', 'Wünsche hinterlegen, Angebote erhalten'), news: L('Only a general newsletter', 'Nur ein allgemeiner Newsletter'), no: L('None found', 'Keine gefunden'), open: L('Not confirmed', 'Nicht bestätigt') };
  const light = ([k, , filter]) => k === 'no' ? 'r' : ['open', 'news'].includes(k) || k === 'match' && !filter ? 'y' : 'g';
  const BELL = 'M6 16v-5a6 6 0 0 1 12 0v5l1.500 2h-15zM10.500 21h3', LIGHT = { g: BELL, y: 'M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 18v.1', r: BELL + 'M4 4l16 16' };
  const alert = a => { const [k, u, filter, note] = a; return `<i class="li ${light(a)}">${ico(LIGHT[light(a)])}</i><b class="al">${u && k !== 'open' ? out(u, kind[k]) : kind[k]}</b>${filter && k !== 'open' ? ` <span class="tagf">${L('with filters', 'mit Filtern')}</span>` : ''}${note ? `<small>${P(note)}${k === 'open' && u ? ' ' + out(u, L('Open page', 'Seite öffnen')) : ''}</small>` : ''}`; };
  const rule = r => r ? `<small>${out(r[0], r[1] === 'robots' ? 'robots.txt' : L('Their terms', 'Zu den Regeln'))}</small>` : '';
  const row = s => `<tr><th scope="row">${s.u ? out(s.u, s.n) : s.n}<small>${type[s.t]}${s.m ? ` · ${L(`every ${s.m} min`, `alle ${s.m} Min.`)}` : ''}</small></th>${s.e ? [...s.e].map((c, i) => `<td class="el"><i class="mk ${c}" title="${mark[c]}">${ico(MARK[c])}</i><span>${short[i]}<em class="sr">: ${mark[c]}</em></span></td>`).join('') : ''}<td class="why">${P(s.w)}${rule(s.r)}</td><td class="alr"><span class="cap">${L('Alerts for new flats', 'Benachrichtigung bei neuen Wohnungen')}</span><div class="bx ${light(s.a)}">${alert(s.a)}</div></td></tr>`;
  const list = g => SOURCES.filter(s => s.g === g);
  const table = g => `<table class="src ${g}"><thead><tr><th scope="col">${L('Landlord and its flat page', 'Vermieter und Angebotsseite')}</th>${g === 'read' ? short.map(t => `<th scope="col" class="el">${t}</th>`).join('') : ''}<th scope="col">${g === 'read' ? L('Rules and gaps', 'Regeln und Lücken') : L('Why', 'Warum')}</th><th scope="col">${L('Alerts from the landlord', 'Benachrichtigung vom Vermieter')}</th></tr></thead><tbody>${list(g).map(row).join('')}</tbody></table>`;
  return `<div class="stiles">${Object.entries(GROUPS).map(([g, t]) => `<button data-a="group" data-v="${g}" class="stile ${g}"><b>${list(g).length}</b><span>${P(t)}</span></button>`).join('')}</div>
<ul class="key">${Object.entries(mark).map(([c, t]) => `<li><i class="mk ${c}">${ico(MARK[c])}</i>${t[0].toUpperCase() + t.slice(1)}</li>`).join('')}</ul>
<ul class="key"><li><b>${L('Alerts from the landlord:', 'Benachrichtigung vom Vermieter:')}</b></li>${[['g', 'available', 'vorhanden'], ['y', 'limited or not confirmed', 'eingeschränkt oder nicht bestätigt'], ['r', 'none found', 'keine gefunden']].map(([c, en, de]) => `<li><i class="li ${c}">${ico(LIGHT[c])}</i>${L(en, de)} (${SOURCES.filter(s => light(s.a) === c).length})</li>`).join('')}</ul>
${Object.entries(GROUPS).map(([g, t]) => `<details class="grp ${g}" id="g-${g}"${g === 'nolist' || g === 'watch' ? '' : ' open'}><summary><i></i><h3>${P(t)}</h3><span class="gcnt">${list(g).length}</span></summary><p class="hint">${L(t[2], t[3])}</p>${table(g)}</details>`).join('')}`;
}
