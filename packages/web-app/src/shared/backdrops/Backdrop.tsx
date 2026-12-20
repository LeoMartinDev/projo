import { BackdropCredits } from './BackdropCredits.tsx'
import type { BackdropImage } from './backdrop-images.ts'
import './backdrops.css'

export type { BackdropImage } from './backdrop-images.ts'

export const Backdrop = ({ image, shade }: { image: BackdropImage; shade: 'hero' | 'split' }) => (
  <>
    <div className={`backdrop backdrop--${shade}`} aria-hidden="true">
      <div className={`backdrop__image backdrop__image--${image}`} />
    </div>
    <BackdropCredits images={[image]} align={shade === 'hero' ? 'end' : 'start'} />
  </>
)
