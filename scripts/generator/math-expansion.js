// Appended only for new slots. Changing the legacy pools would change saved questions.
export const expansion = {
  trig: {
    e: [
      r => {
        const a = r.int(11, 78);
        return {
          prompt: `A ramp rises ${a} centimeters over a horizontal distance of 100 centimeters. What is the tangent of the angle the ramp makes with the horizontal?`,
          ans: a / 100, wrong: [a, a / 10, (100 - a) / 100],
          explanation: `Tangent is opposite over adjacent. Divide the rise by the horizontal distance to obtain ${a}/100 = ${a / 100}.`,
          check: Math.abs(a / 100 * 100 - a) < 1e-8,
        };
      },
      r => {
        const a = r.int(12, 83);
        return {
          prompt: `In right triangle PQR, angle R measures 90° and angle P measures ${a}°. For which acute angle x, in degrees, is cos x equal to sin P?`,
          ans: 90 - a, wrong: [a, 180 - a, 90 + a],
          explanation: `The sine of an acute angle equals the cosine of its complement. Subtract ${a}° from 90° to get ${90 - a}°.`,
          check: Math.abs(Math.cos((90 - a) * Math.PI / 180) - Math.sin(a * Math.PI / 180)) < 1e-8,
        };
      },
    ],
    m: [r => {
      const a = r.int(3, 16), b = r.int(2, 8), h = 3 * a + b;
      return {
        prompt: `From a platform ${b} meters above level ground, an observer looks at the top of a tower ${4 * a} meters away horizontally. The tangent of the angle of elevation is 0.75. What is the height of the tower in meters if the observation point is at platform level?`,
        ans: h, wrong: [3 * a, 3 * a - b, 4 * a + b],
        explanation: `The vertical rise from the platform is 0.75 × ${4 * a} = ${3 * a} meters. Add the platform height of ${b} meters to obtain ${h} meters.`,
        check: (h - b) / (4 * a) === 0.75,
      };
    }],
  },
  stats: {
    h: [r => {
      const n = r.int(6, 18), m = r.int(25, 50), delta = r.int(1, 3), low = r.int(5, 19);
      const high = low + n * delta;
      return {
        prompt: `The mean of ${n} measurements is ${m}. One measurement, recorded as ${low}, is corrected, increasing the mean to ${m + delta}. What is the corrected measurement?`,
        ans: high, wrong: [n * delta, low + delta, m + delta],
        explanation: `The total increases by ${n} × (${m + delta} − ${m}) = ${n * delta}. Since only one value changed, its corrected value is ${low} + ${n * delta} = ${high}.`,
        check: (n * m - low + high) / n === m + delta,
      };
    }],
  },
};