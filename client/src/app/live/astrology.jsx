// Екран Astrology: натальна карта з дати народження, поточні транзити, найближчі фази Місяця (GET /astrology).
import { get, post } from '../../lib/api.js'
import { formatDay } from '../format.js'
import { t } from '../../i18n/index.js'
import { loadSettings } from './common.js'
import { ProfileModal } from './profile.jsx'
import { Ov, Zone } from './parts.jsx'
import { ReportDialog, UpgradeDialog } from './reports.jsx'
import { CompatibilityDialog } from './CompatibilityDialog.jsx'
import { NatalChartDialog } from './NatalChartDialog.jsx'
import { ZodiacWheel } from './ZodiacWheel.jsx'
import { SIGN_ARC_DEGREES, SIGN_GLYPHS } from './zodiacWheel.constants.js'

const PLANETS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']
// англійські id знаків від сервера (sign) у порядку зодіаку: індекс — це індекс у SIGN_GLYPHS
const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
// у плиті праворуч від рядків «Planets» і «Your Essentials» намальовано знаки з макета: їх закриваємо й показуємо справжні
const PLANET_ROWS = [278.5, 311.5, 344, 375, 407.5, 440, 471, 502, 532.5, 563.5]
const ESSENTIAL_ROWS = [659, 696, 734]
const glyphOf = (sign) => SIGN_GLYPHS[SIGNS.indexOf(sign)] ?? ''
function SignGlyph({ cx, cy, sign }) {
  return (
    <Ov at={[cx - 16, cy - 15, 33, 30, 8]} className="sign-glyph ov-none" aria-hidden="true">
      {glyphOf(sign)}
    </Ov>
  )
}
const signOf = (natal, planet) => natal?.planets.find((p) => p.name === planet)?.sign
// асцендент сервер віддає лише назвою мовою запиту; знак беремо з його довготи (без часу народження її немає)
const ascendantSign = (natal) => (natal?.ascendant && natal.angles?.ascendant != null ? SIGNS[Math.floor(natal.angles.ascendant / SIGN_ARC_DEGREES) % 12] : undefined)
const CURRENT = ['Mercury in Gemini', 'Venus in Leo', 'Mars in Taurus']
const DASH = '—'

export const astrology = {
  bind: [
    ...PLANETS.map((find) => ({ find, offset: 1, key: `pl.${find}`, rx: 1426 })), // знаки вирівняні по правому краю, перед значком планети
    // знаки праворуч вирівняні по правому краю перед значком знаку (довгий «Sagittarius» інакше налазив на значок)
    { find: 'Sun Sign', offset: 1, key: 'ess.sun', maxw: 78, rx: 936 },
    { find: 'Moon Sign', offset: 1, key: 'ess.moon', maxw: 78, rx: 936 },
    { find: 'Ascendant', offset: 1, key: 'ess.asc', maxw: 78, rx: 936 },
    ...CURRENT.map((find, i) => ({ find, key: `cur${i}` })),
    { find: 'New Moon', key: 'ev0.name', maxw: 85 }, // праворуч одразу дата
    { find: 'Nov 1, 2026', key: 'ev0.date' },
    { find: 'Full Moon', key: 'ev1.name', maxw: 85 },
    { find: 'Nov 15, 2026', key: 'ev1.date' },
  ],
  async load() {
    const [a, profile, s] = await Promise.all([get('/astrology'), get('/profile'), loadSettings()])
    const values = { 'ess.sun': a.natal?.sun ?? DASH, 'ess.moon': a.natal?.moon ?? DASH, 'ess.asc': a.natal?.ascendant ?? DASH }
    PLANETS.forEach((p) => (values[`pl.${p}`] = a.natal?.planets.find((x) => x.name === p)?.signName ?? DASH))
    a.current.forEach((p, i) => (values[`cur${i}`] = p.label))
    a.events.forEach((e, i) => {
      values[`ev${i}.name`] = e.name
      values[`ev${i}.date`] = formatDay(e.date, s.dateFormat)
    })
    return { values, data: { astro: a, profile } }
  },
  actions: {
    'Generate Report': async (ctx) => {
      if (ctx.data.profile.plan === 'free') return ctx.openModal({ name: 'upgrade' })
      if (!ctx.data.astro.natal) return ctx.openModal({ name: 'profile' })
      // звіт показуємо одразу, а не лише рахуємо в профілі
      ctx.openModal({ name: 'report', report: await post('/astrology/reports') })
    },
  },
  Over({ ctx }) {
    const need = ctx.data && !ctx.data.astro.natal
    // з датою народження — натальна карта, без неї — небо зараз
    const natal = ctx.data?.astro.natal
    const chart = natal ?? ctx.data?.astro.sky
    return (
      <>
        {chart && <ZodiacWheel planets={chart.planets} aspects={chart.aspects} houses={natal?.houses} angles={natal?.angles} label={t('Zodiac wheel')} />}
        {ctx.data && (
          <>
            {PLANETS.map((name, i) => (
              <SignGlyph key={name} cx={1447} cy={PLANET_ROWS[i]} sign={signOf(natal, name)} />
            ))}
            {[signOf(natal, 'Sun'), signOf(natal, 'Moon'), ascendantSign(natal)].map((sign, i) => (
              <SignGlyph key={i} cx={953} cy={ESSENTIAL_ROWS[i]} sign={sign} />
            ))}
          </>
        )}
        {need && (
          <div className="toast" role="status">
            {t('Add your birth date to see your natal chart')}
            <button type="button" onClick={() => ctx.openModal({ name: 'profile' })}>{t('Add')}</button>
          </div>
        )}
        {/* рядки меню та картка подій ведуть на сторінку «Cosmic Today» (транзити, прогноз, календар) */}
        <Zone at={[300, 210, 390, 88]} label="Natal Chart" onClick={() => ctx.openModal({ name: natal ? 'natal' : 'profile' })} />
        <Zone at={[300, 300, 390, 92]} label="Transits" onClick={() => ctx.go('/today?section=transits')} />
        <Zone at={[300, 393, 390, 90]} label="Compatibility" onClick={() => ctx.openModal({ name: 'compat' })} />
        <Zone at={[300, 485, 390, 88]} label="Daily Forecast" onClick={() => ctx.go('/today?section=forecast')} />
        <Zone at={[300, 575, 390, 92]} label="Astro Calendar" onClick={() => ctx.go('/today?section=calendar')} />
        <Zone at={[1255, 598, 232, 165, 22]} label="Upcoming Events" onClick={() => ctx.go('/today')} />
        {ctx.modal?.name === 'natal' && natal && <NatalChartDialog natal={natal} onClose={ctx.closeModal} />}
        {ctx.modal?.name === 'compat' && ctx.data && <CompatibilityDialog profile={ctx.data.profile} onClose={ctx.closeModal} />}
        {ctx.modal?.name === 'profile' && <ProfileModal ctx={ctx} profile={ctx.data?.profile} />}
        {ctx.modal?.name === 'upgrade' && <UpgradeDialog onClose={ctx.closeModal} onPlans={() => (ctx.closeModal(), ctx.go('/pricing'))} />}
        {ctx.modal?.name === 'report' && <ReportDialog report={ctx.modal.report} onClose={ctx.closeModal} />}
      </>
    )
  },
}
