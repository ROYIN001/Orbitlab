/**
 * The azimuths launch vehicles leave a site on, where the operator publishes them (plan S20-LV, §2 step 1).
 *
 * A range that forbids the direct heading into a sun-synchronous plane sends the vehicle off to one side of it, and the
 * upper stages turn into the plane later. That turn costs speed a flight on the plane's own heading would keep.
 *
 * The sources do not say whether the angle is over the turning ground or inertial. It is flown as inertial, as
 * `OrbitSpec.flightAzimuth` is; read over the ground it would differ by 2.6° on the 140° row and less on the others.
 */
export interface LaunchAzimuth {
  siteId: string;
  /** the catalogue vehicle (`vehicleDataId`) */
  vehicleId: string;
  /** the inclinations it was published for, deg: the row holds between them */
  inclination: readonly [number, number];
  azimuthDeg: number;
  source: string;
}

export const LAUNCH_AZIMUTHS: readonly LaunchAzimuth[] = [
  { siteId: 'sriharikota', vehicleId: 'pslvxl', inclination: [96, 100], azimuthDeg: 140,
    source: 'https://www.isro.gov.in/media_isro/pdf/Missions/PSLVC54/PSLVC54_EOS6_Brochure.pdf and https://www.isro.gov.in/media_isro/pdf/PSLVC61/PSLV_C61_EOS_09_Brochure.pdf' },
  { siteId: 'tanegashima', vehicleId: 'h2a202', inclination: [96, 100], azimuthDeg: 110,
    source: 'https://www.jaxa.jp/press/2017/10/20171027_h2af37_j.pdf' },
  { siteId: 'tanegashima', vehicleId: 'h2a202', inclination: [18, 29], azimuthDeg: 96,
    source: 'https://www.jaxa.jp/press/2016/09/20160902_h2af31.pdf' },
  { siteId: 'tanegashima', vehicleId: 'h2a202', inclination: [29, 35], azimuthDeg: 93,
    source: 'https://www.jaxa.jp/press/2017/04/20170410_h2af34.pdf' },
  { siteId: 'tanegashima', vehicleId: 'h3', inclination: [96, 100], azimuthDeg: 90.8,
    source: 'https://www.jaxa.jp/press/2023/12/files/20231228-1_01.pdf' },
  { siteId: 'tanegashima', vehicleId: 'h3', inclination: [18, 35], azimuthDeg: 90,
    source: 'https://www.jaxa.jp/press/2026/07/files/jaxa20260708-1_01.pdf' },
];

/** The published azimuth for a vehicle leaving a site for an inclination (deg), or undefined. */
export function publishedAzimuth(siteId: string, vehicleId: string, inclinationDeg: number): number | undefined {
  return LAUNCH_AZIMUTHS.find((r) => r.siteId === siteId && r.vehicleId === vehicleId
    && inclinationDeg >= r.inclination[0] && inclinationDeg <= r.inclination[1])?.azimuthDeg;
}
