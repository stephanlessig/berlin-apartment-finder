// The message to a landlord. Always German, filled in from the person's account.
export const TEMPLATE = `Guten Tag,

ich interessiere mich für die Wohnung mit {Zimmer} Zimmern in {PLZ} Berlin. {Haushalt}
{Mitgliedschaft}
Über eine Einladung zur Besichtigung freue ich mich.

Freundliche Grüße
{Name}, {Telefon}`;
const SHORT = `Guten Tag, ich interessiere mich für diese Wohnung. {Haushalt} Über eine Einladung zur Besichtigung freue ich mich. {Name}, {Telefon}`;

export function letter(f, me, member) {
  const house = [me.people && (me.people === 1 ? 'Ich ziehe allein ein.' : `Wir ziehen mit ${me.people} Personen ein.`), me.income && `Das Haushaltsnettoeinkommen beträgt ${me.income.toLocaleString('de-DE')} € im Monat.`, me.wbs && `Ein WBS ${me.wbs} liegt vor.`].filter(Boolean).join(' ');
  const values = { Zimmer: f.rooms == null ? '' : String(f.rooms).replace('.', ','), PLZ: f.plz ?? '', Haushalt: house, Personen: me.people ?? '', Einkommen: me.income ?? '', WBS: me.wbs, Name: me.name, Telefon: me.phone,
    Mitgliedschaft: f.type !== 'coop' ? '' : member ? 'Ich bin bereits Mitglied Ihrer Genossenschaft.' : 'Ich möchte gern Mitglied Ihrer Genossenschaft werden.' };
  const fill = t => t.replace(/\{(\p{L}+)\}/gu, (m, k) => values[k] ?? m).replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/[, ]+$/, '').trim();
  const long = fill(me.message || TEMPLATE);
  return f.limit && long.length > f.limit ? fill(SHORT) : long;
}
