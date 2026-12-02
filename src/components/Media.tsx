import { useState, type ImgHTMLAttributes } from 'react'

type MediaProps = ImgHTMLAttributes<HTMLImageElement> & { image: string; alt: string }

export default function Media({ image, alt, onLoad, onError, ...props }: MediaProps) {
  const [loadedImage, setLoadedImage] = useState('')
  const base = import.meta.env.BASE_URL + 'images/'
  const filename = image.includes('.') ? image : image + '.webp'
  return (
    <img {...props} key={image} src={base + filename} alt={alt} data-loading={loadedImage !== image}
      onLoad={(event) => {
        setLoadedImage(image)
        onLoad?.(event)
      }}
      onError={(event) => {
        const picture = event.currentTarget
        if (!picture.src.endsWith('/fallback.svg')) picture.src = base + 'fallback.svg'
        else setLoadedImage(image)
        onError?.(event)
      }}
    />
  )
}
