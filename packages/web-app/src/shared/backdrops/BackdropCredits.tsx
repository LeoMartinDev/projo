import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'

import { backdropCredits, type BackdropImage } from './backdrop-images.ts'

const CreditLink = ({ image, withLabel = true }: { image: BackdropImage; withLabel?: boolean }) => {
  const { t } = useTranslation()
  const credit = backdropCredits[image]
  return (
    <a
      className="backdrop__credit-link"
      href={credit.source}
      target="_blank"
      rel="noreferrer noopener"
      tabIndex={-1}
    >
      {withLabel ? `${t('common.photo')} ` : undefined}
      {credit.author} · {credit.license}
    </a>
  )
}

export const BackdropCredits = ({
  images,
  align,
}: {
  images: readonly BackdropImage[]
  align: 'start' | 'end' | 'center'
}) => {
  const { t } = useTranslation()
  const [first] = images
  if (first === undefined) return undefined
  const multiple = images.length > 1
  const className = `backdrop__credits backdrop__credits--${align}${multiple ? ' backdrop__credits--multiple' : ''}`
  return (
    <div className={className}>
      {multiple ? <span>{t('common.photos')} </span> : undefined}
      {images.map((image, index) => (
        <Fragment key={image}>
          {index === 0 ? undefined : ' · '}
          <CreditLink image={image} withLabel={!multiple} />
        </Fragment>
      ))}
    </div>
  )
}
