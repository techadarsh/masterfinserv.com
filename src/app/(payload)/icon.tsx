import { ImageResponse } from 'next/og'
import { LogoMark } from '@/components/brand/Logo'

export const size = { width: 64, height: 64 }
export const contentType = 'image/png'

/** Tab icon of the admin panel, drawn from the brand mark so it follows the logo. */
export default function Icon() {
  return new ImageResponse(<LogoMark width={64} height={64} />, size)
}
