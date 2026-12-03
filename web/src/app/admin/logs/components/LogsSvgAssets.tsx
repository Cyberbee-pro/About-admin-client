"use client";

import React, { useId } from "react";

export interface RealStatSvgProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fillColor: string;
  cornerColor?: string;
  isHovered?: boolean;
}

/**
 * Verbatim geometry from `web/public/common/logs assets/stat.svg` (`viewBox="0 0 21 21"`).
 */
export function RealStatSvg({
  x = 0,
  y = 0,
  width = 38,
  height = 38,
  fillColor,
  cornerColor = "#FA850D",
  isHovered = false,
}: RealStatSvgProps) {
  return (
    <svg
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox="0 0 21 21"
      fill="none"
      data-svg-asset="stat.svg"
    >
      <rect
        width="23.7357"
        height="9.18603"
        transform="matrix(0.884744 -0.466078 0 1 0 11.0625)"
        fill={fillColor}
        stroke={isHovered ? "#ffffff" : "none"}
        strokeWidth={isHovered ? 0.9 : 0}
      />
      <rect
        width="6.47337"
        height="3.0171"
        transform="matrix(0.884744 -0.466078 0 1 0 11.0625)"
        fill={cornerColor}
      />
    </svg>
  );
}

export interface RealStatPlusPlusSvgProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  isHovered?: boolean;
}

/**
 * Verbatim geometry from `web/public/common/logs assets/stat++.svg` (`viewBox="0 0 29 21"`).
 */
export function RealStatPlusPlusSvg({
  x = 0,
  y = 0,
  width = 54,
  height = 39,
  isHovered = false,
}: RealStatPlusPlusSvgProps) {
  return (
    <svg
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox="0 0 29 21"
      fill="none"
      data-svg-asset="stat++.svg"
    >
      <rect
        width="23.7357"
        height="9.18603"
        transform="matrix(0.884744 -0.466078 0 1 3.5 11.0625)"
        fill="#6BFFB6"
        stroke={isHovered ? "#ffffff" : "none"}
        strokeWidth={isHovered ? 0.9 : 0}
      />
      <rect
        width="6.47337"
        height="3.0171"
        transform="matrix(0.884744 -0.466078 0 1 3.5 11.0625)"
        fill="#FA850D"
      />
      <path d="M0.5 20V17.6L28.5 2V4.4L0.5 20Z" fill="#7B47DC" stroke="#7B47DC" />
    </svg>
  );
}

export interface RealStatHazzSvgProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fillColor?: string;
  isHovered?: boolean;
}

/**
 * Verbatim geometry from `web/public/common/logs assets/stat -- hazz.svg` (`viewBox="0 0 36 37"`),
 * with unique per-instance clip/repeat IDs and severity-tinted body fill.
 */
export function RealStatHazzSvg({
  x = 0,
  y = 0,
  width = 66,
  height = 68,
  fillColor = "#6BFFB6",
  isHovered = false,
}: RealStatHazzSvgProps) {
  const uid = useId().replace(/:/g, "");
  const clip0 = `hazz_c0_${uid}`;
  const clip1 = `hazz_c1_${uid}`;
  const clip2 = `hazz_c2_${uid}`;
  const rg1 = `hazz_rg1_${uid}`;
  const rg2 = `hazz_rg2_${uid}`;

  return (
    <svg
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox="0 0 36 37"
      fill="none"
      data-svg-asset="stat -- hazz.svg"
    >
      <g clipPath={`url(#${clip0})`}>
        <rect
          width="41.1607"
          height="16.4933"
          transform="matrix(0.87462 -0.48481 0 1 0 19.9551)"
          fill={fillColor}
          stroke={isHovered ? "#ffffff" : "none"}
          strokeWidth={isHovered ? 0.9 : 0}
        />
        <g clipPath={`url(#${clip1})`}>
          <g id={rg1} data-figma-trr="l6u0.45-0f">
            <path
              d="M29.7285 4.37114L32.96 0.588599L36.1915 -3.19395L36.9994 -2.07962L30.5364 5.48546L29.7285 4.37114Z"
              fill="#FA850D"
            />
          </g>
          <use href={`#${rg1}`} transform="translate(0 4.17141)" />
          <use href={`#${rg1}`} transform="translate(0 8.34283)" />
          <use href={`#${rg1}`} transform="translate(0 12.5142)" />
          <use href={`#${rg1}`} transform="translate(0 16.6857)" />
          <use href={`#${rg1}`} transform="translate(0 20.8571)" />
        </g>
        <g clipPath={`url(#${clip2})`}>
          <g id={rg2} data-figma-trr="l6u0.45-0f">
            <path
              d="M6.27148 18.3711L3.03997 14.5886L-0.191543 10.8061L-0.999421 11.9204L5.46361 19.4855L6.27148 18.3711Z"
              fill="#FA850D"
            />
          </g>
          <use href={`#${rg2}`} transform="translate(0 4.17141)" />
          <use href={`#${rg2}`} transform="translate(0 8.34283)" />
          <use href={`#${rg2}`} transform="translate(0 12.5142)" />
          <use href={`#${rg2}`} transform="translate(0 16.6857)" />
          <use href={`#${rg2}`} transform="translate(0 20.8571)" />
        </g>
      </g>
      <defs>
        <clipPath id={clip0}>
          <rect
            width="41.1607"
            height="16.4933"
            fill="white"
            transform="matrix(0.87462 -0.48481 0 1 0 19.9551)"
          />
        </clipPath>
        <clipPath id={clip1}>
          <rect
            width="7.64951"
            height="30.8569"
            fill="white"
            transform="matrix(-0.784364 -0.0818881 0 1 37 -4.08687)"
          />
        </clipPath>
        <clipPath id={clip2}>
          <rect
            width="7.64951"
            height="30.8569"
            fill="white"
            transform="matrix(0.784364 -0.0818881 0 1 -1 9.91313)"
          />
        </clipPath>
      </defs>
    </svg>
  );
}

export interface RealClusterSvgProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

/**
 * Verbatim geometry from `web/public/common/logs assets/pent-set.svg` (`viewBox="0 0 22 24"`).
 */
export function RealPentSetSvg({
  x = 0,
  y = 0,
  width = 40,
  height = 44,
}: RealClusterSvgProps) {
  const uid = useId().replace(/:/g, "");
  const m0 = `pent_m0_${uid}`;
  const m1 = `pent_m1_${uid}`;
  const m2 = `pent_m2_${uid}`;

  return (
    <svg
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox="0 0 22 24"
      fill="none"
      data-svg-asset="pent-set.svg"
    >
      <path d="M12 6L9 11.1962H3L0 6L3 0.803848H9L12 6Z" fill="black" />
      <mask id={m0} fill="white">
        <path d="M12 6L9 11.1962H3L0 6L3 0.803848H9L12 6Z" />
      </mask>
      <path
        d="M12 6L9 11.1962H3L0 6L3 0.803848H9L12 6Z"
        strokeWidth="2"
        stroke="#FA850D"
        mask={`url(#${m0})`}
      />
      <path d="M22 12L19 17.1962H13L10 12L13 6.80385H19L22 12Z" fill="black" />
      <mask id={m1} fill="white">
        <path d="M22 12L19 17.1962H13L10 12L13 6.80385H19L22 12Z" />
      </mask>
      <path
        d="M22 12L19 17.1962H13L10 12L13 6.80385H19L22 12Z"
        strokeWidth="2"
        stroke="#FA850D"
        mask={`url(#${m1})`}
      />
      <path d="M12 18L9 23.1962H3L0 18L3 12.8038H9L12 18Z" fill="black" />
      <mask id={m2} fill="white">
        <path d="M12 18L9 23.1962H3L0 18L3 12.8038H9L12 18Z" />
      </mask>
      <path
        d="M12 18L9 23.1962H3L0 18L3 12.8038H9L12 18Z"
        strokeWidth="2"
        stroke="#FA850D"
        mask={`url(#${m2})`}
      />
    </svg>
  );
}

/**
 * Verbatim geometry from `web/public/common/logs assets/end_node_pents.svg` (`viewBox="0 0 42 36"`).
 */
export function RealEndNodePentsSvg({
  x = 0,
  y = 0,
  width = 78,
  height = 67,
}: RealClusterSvgProps) {
  const uid = useId().replace(/:/g, "");
  const paths = [
    "M32 24L29 29.1962H23L20 24L23 18.8038H29L32 24Z",
    "M22 18L19 23.1962H13L10 18L13 12.8038H19L22 18Z",
    "M32 12L29 17.1962H23L20 12L23 6.80385H29L32 12Z",
    "M42 30L39 35.1962H33L30 30L33 24.8038H39L42 30Z",
    "M22 30L19 35.1962H13L10 30L13 24.8038H19L22 30Z",
    "M42 7L39 12.1962H33L30 7L33 1.80385H39L42 7Z",
    "M22 6L19 11.1962H13L10 6L13 0.803848H19L22 6Z",
    "M12 24L9 29.1962H3L0 24L3 18.8038H9L12 24Z",
    "M12 12L9 17.1962H3L0 12L3 6.80385H9L12 12Z",
  ];

  return (
    <svg
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox="0 0 42 36"
      fill="none"
      data-svg-asset="end_node_pents.svg"
    >
      {paths.map((d, i) => {
        const maskId = `endp_m${i}_${uid}`;
        return (
          <React.Fragment key={i}>
            <path d={d} fill="black" />
            <mask id={maskId} fill="white">
              <path d={d} />
            </mask>
            <path d={d} strokeWidth="2" stroke="#FA850D" mask={`url(#${maskId})`} />
          </React.Fragment>
        );
      })}
    </svg>
  );
}
