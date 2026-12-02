import type { Properties } from "csstype"

type CSSVariables = {
  /**
   * CSS custom property, available to declarations through var(--name).
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties
   */
  readonly [TName in `--${string}`]?: number | string
}

/**
 * CamelCase CSS declarations, including vendor prefixes and CSS custom properties.
 * Numeric lengths use pixels; unitless properties and custom properties keep numbers.
 */
interface CSSProperties extends Properties<number | string>, CSSVariables {}

export type { CSSProperties }
