import type { ImgHTMLAttributes } from 'react'

type MediaProps = ImgHTMLAttributes<HTMLImageElement> & { image: string; alt: string }

export default function Media({ image, alt, ...props }: MediaProps) {
  const base = import.meta.env.BASE_URL + 'images/'
  const filename = image.includes('.') ? image : image + '.webp'
  return (
    <img {...props} src={base + filename} alt={alt}
      onError={(event) => {
        const picture = event.currentTarget
        if (!picture.src.endsWith('/fallback.svg')) picture.src = base + 'fallback.svg'
      }}
    />
  )
}
