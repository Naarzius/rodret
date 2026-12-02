/** Samma vägledning på storbilden, i introduktionen och via deltagarnas QR-länk. */
export function NivaVagledning() {
  return (
    <section className="max-w-3xl space-y-2 text-sm leading-relaxed">
      <h3 className="font-sans font-bold">Lyft blicken – se enhetens större bild</h3>
      <p>
        Utgå från ert uppdrag och hur er enhet bidrar till Organisationen:s affärsplan och affärsmål.
        Beskriv återkommande styrkor, utmaningar och förändringsbehov som påverkar verksamheten
        och dem ni finns till för.
      </p>
      <p>
        Konkreta exempel är välkomna – fundera på vad de säger om helheten. Enskilda åtgärder,
        personärenden och individuella arbetsmiljöfrågor är viktiga, men tas om hand i andra forum.
      </p>
      <dl className="space-y-1.5 border-t border-border pt-2">
        <div><dt className="inline font-semibold">Enskild åtgärd: </dt><dd className="inline">”Vi behöver en ny gräsmatta.”</dd></div>
        <div><dt className="inline font-semibold">Verksamhetsnivå: </dt><dd className="inline">”Vi har svårt att hålla en jämn kvalitet i våra utemiljöer, vilket påverkar hyresgästernas trivsel.”</dd></div>
        <div><dt className="inline font-semibold">Önskat läge: </dt><dd className="inline">”Våra utemiljöer håller en jämn kvalitet och bidrar till trivsamma bostadsområden.”</dd></div>
      </dl>
    </section>
  );
}