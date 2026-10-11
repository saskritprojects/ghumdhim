import wordmark from '../assets/ghumdhim-wordmark-clear.png'

const sizes = {
  sm: 'h-9', /* 36px — matches circular logo */
  md: 'h-9 sm:h-10', /* 36–40px */
  lg: 'h-10 sm:h-11',
  xl: 'h-12 sm:h-14',
}

export default function BrandWordmark({ size = 'md', className = '' }) {
  return (
    <img
      src={wordmark}
      alt="GhumDhim"
      className={`w-auto object-contain object-left ${sizes[size] || sizes.md} ${className}`}
      draggable={false}
    />
  )
}
