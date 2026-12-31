// The contact page. Anyone can write, only the owner reads the messages (under Account).
export const TOPICS = {
  landlord: { list: ['Please list our flats', 'Unsere Wohnungen aufnehmen'], consent: ['We agree to being listed', 'Wir sind mit der Anzeige einverstanden'], object: ['We object to being listed', 'Wir widersprechen der Anzeige'], other: ['Something else', 'Etwas anderes'] },
  user: { feature: ['Suggest a feature', 'Funktion vorschlagen'], bug: ['Report a problem', 'Fehler melden'], question: ['Ask a question', 'Frage stellen'], other: ['Something else', 'Etwas anderes'] },
};
const HELP = {
  list: ['Please add a link to your page with flats and tell us which details, photos and texts may be shown.', 'Bitte nenne den Link zur Angebotsseite und welche Angaben, Fotos und Texte gezeigt werden dürfen.'],
  consent: ['Please say what you agree to: facts about the flats, photos, descriptions, your logo.', 'Bitte schreib, wofür die Zustimmung gilt: Eckdaten der Wohnungen, Fotos, Beschreibungen, Logo.'],
  object: ['Please say what should no longer be shown: all flats, or only photos, descriptions or your logo.', 'Bitte schreib, was nicht mehr gezeigt werden soll: alle Wohnungen oder nur Fotos, Beschreibungen oder Logo.'],
  bug: ['What did you do, what happened, and on which device and browser?', 'Was hast du gemacht, was ist passiert, und mit welchem Gerät und Browser?'],
};
const MAIL = '<a href="mailto:info@berlinapartmentfinder.de">info@berlinapartmentfinder.de</a>';

/** c = { role, topic, sent, error } */
export function contact(c, L, esc, form = true) {
  if (!form) return `<p class="lead">${L('For landlords and for people looking for a flat.', 'Für Vermieter und Wohnungssuchende.')}</p><p>${L('Landlords can ask to be listed, agree or object. Users can send ideas, questions and problems. Please write to', 'Vermieter können um Aufnahme bitten, zustimmen oder widersprechen. Nutzerinnen und Nutzer können Ideen, Fragen und Fehler schicken. Bitte schreib an')} ${MAIL}.</p>`;
  if (c.sent) return `<div class="sent" role="status"><h2>${L('Thank you, your message has arrived', 'Danke, die Nachricht ist angekommen')}</h2><p>${c.role === 'landlord' ? L('It will be read personally. You will get an answer by email.', 'Sie wird persönlich gelesen. Die Antwort kommt per E-Mail.') : L('It will be read personally. If you left an email address, you may get an answer there.', 'Sie wird persönlich gelesen. Mit E-Mail-Adresse kann eine Antwort dorthin kommen.')}</p><p><button data-a="again">${L('Write another message', 'Weitere Nachricht schreiben')}</button></p></div>`;
  const land = c.role === 'landlord', t = TOPICS[c.role], help = HELP[c.topic];
  return `<p class="lead">${L('For landlords and for people looking for a flat. You do not need an account.', 'Für Vermieter und Wohnungssuchende. Ein Konto ist nicht nötig.')}</p>
<form id="mf" class="box"><fieldset class="roles"><legend>${L('I am writing as', 'Ich schreibe als')}</legend>${[['landlord', 'Landlord', 'Vermieter', 'List flats, agree or object', 'Aufnehmen, zustimmen, widersprechen'], ['user', 'User', 'Nutzerin oder Nutzer', 'Ideas, problems, questions', 'Ideen, Fehler, Fragen']].map(r => `<label><input type="radio" name="role" value="${r[0]}"${c.role === r[0] ? ' checked' : ''}><b>${L(r[1], r[2])}</b><span class="hint">${L(r[3], r[4])}</span></label>`).join('')}</fieldset>
<label class="f">${L('Topic', 'Thema')}<select id="m-topic">${Object.keys(t).map(k => `<option value="${k}"${k === c.topic ? ' selected' : ''}>${L(...t[k])}</option>`).join('')}</select></label>
<div class="fg"><label class="f">${land ? 'Name' : L('Name (optional)', 'Name (freiwillig)')}<input id="m-name" maxlength="120" autocomplete="name"${land ? ' required' : ''}></label>
${land ? `<label class="f">${L('Company or cooperative', 'Unternehmen oder Genossenschaft')}<input id="m-org" maxlength="160" autocomplete="organization" required></label>` : ''}
<label class="f">${land ? L('Email', 'E-Mail') : L('Email for a reply (optional)', 'E-Mail für eine Antwort (freiwillig)')}<input id="m-mail" type="email" maxlength="200" autocomplete="email"${land ? ' required' : ''}></label></div>
<label class="f">${L('Message', 'Nachricht')}<textarea id="m-body" rows="6" minlength="10" maxlength="4000" required${help ? ' aria-describedby="mh"' : ''}></textarea></label>${help ? `<p class="hint" id="mh">${L(...help)}</p>` : ''}
<label class="trap" aria-hidden="true">Website<input id="m-web" tabindex="-1" autocomplete="off"></label>
${c.error ? `<p class="err" role="alert">${esc(c.error)}</p>` : ''}
<div class="acts"><button class="pri">${L('Send message', 'Nachricht senden')}</button></div>
<p class="hint">${L('Only the person who runs this site can read your message. More in the', 'Nur die Person, die diese Seite betreibt, kann die Nachricht lesen. Mehr dazu in der')} <a href="#privacy">${L('privacy policy', 'Datenschutzerklärung')}</a>.</p></form>
<p>${L('You can also write an email to', 'Du kannst auch eine E-Mail schreiben an')} ${MAIL}.</p>`;
}

/** The owner's list. Senders are strangers, so everything is shown as plain text. */
export const inbox = (list, L, esc, when) => list.map(m => {
  const topic = L(...(TOPICS[m.role]?.[m.topic] ?? ['Message', 'Nachricht']));
  return `<article class="msg${m.done ? ' done' : ''}"><h3>${m.done ? '' : `<span class="n">${L('New', 'Neu')}</span> `}${topic}</h3><p class="hint">${[m.role === 'landlord' ? L('Landlord', 'Vermieter') : L('User', 'Nutzer'), m.org, m.name, when(m.at)].filter(Boolean).map(esc).join(' · ')}</p>
<p class="body">${esc(m.body)}</p>${m.role === 'landlord' ? `<p class="hint">${L('The sender is not verified. Nothing on the site has changed because of this message.', 'Der Absender ist nicht geprüft. Durch diese Nachricht hat sich auf der Seite nichts geändert.')}</p>` : ''}
<div class="acts">${m.email ? `<a class="btn" href="mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent('Berlin Apartment Finder: ' + topic)}">${L('Reply to', 'Antworten an')} ${esc(m.email)}</a>` : ''}<button type="button" data-a="msgDone" data-id="${m.id}">${m.done ? L('Mark as new', 'Als neu markieren') : L('Mark as done', 'Als erledigt markieren')}</button>${m.done ? `<button type="button" data-a="msgAsk" data-id="${m.id}">${L('Delete', 'Löschen')}</button>` : ''}</div></article>`;
}).join('') || `<p>${L('No messages yet.', 'Noch keine Nachrichten.')}</p>`;
