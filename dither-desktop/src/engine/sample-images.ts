/**
 * Built-in sample images generated via OffscreenCanvas / Canvas
 * Allows testing algorithms immediately without needing local images.
 */

export interface SampleImage {
  id: string;
  name: string;
  description: string;
  width: number;
  height: number;
  generate: () => ImageData;
}

export const SAMPLE_IMAGES: SampleImage[] = [
  {
    id: 'sample-radial-gradient',
    name: 'Radial Gradient Sphere',
    description: 'Smooth spherical gradient to test halftone dot distribution and banding.',
    width: 600,
    height: 600,
    generate: () => {
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 600;
      const ctx = canvas.getContext('2d')!;

      // Background dark
      ctx.fillStyle = '#0a0a0f';
      ctx.fillRect(0, 0, 600, 600);

      // Radial gradient sphere
      const radGrad = ctx.createRadialGradient(250, 240, 20, 300, 300, 260);
      radGrad.addColorStop(0, '#ffffff');
      radGrad.addColorStop(0.3, '#d8d8e8');
      radGrad.addColorStop(0.65, '#555566');
      radGrad.addColorStop(0.85, '#1e1e24');
      radGrad.addColorStop(1, '#050508');

      ctx.beginPath();
      ctx.arc(300, 300, 250, 0, Math.PI * 2);
      ctx.fillStyle = radGrad;
      ctx.fill();

      return ctx.getImageData(0, 0, 600, 600);
    },
  },
  {
    id: 'sample-step-wedge',
    name: 'Tonal Step Wedge & Linear Ramp',
    description: 'Calibrated gray levels and continuous gradient for quantization fidelity.',
    width: 640,
    height: 480,
    generate: () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext('2d')!;

      // 16 Discrete gray steps top half
      const steps = 16;
      const stepWidth = 640 / steps;
      for (let i = 0; i < steps; i++) {
        const val = Math.round((i / (steps - 1)) * 255);
        ctx.fillStyle = `rgb(${val}, ${val}, ${val})`;
        ctx.fillRect(i * stepWidth, 0, stepWidth + 1, 240);
      }

      // Continuous gradient bottom half
      const linGrad = ctx.createLinearGradient(0, 0, 640, 0);
      linGrad.addColorStop(0, '#000000');
      linGrad.addColorStop(0.5, '#7f7f7f');
      linGrad.addColorStop(1, '#ffffff');

      ctx.fillStyle = linGrad;
      ctx.fillRect(0, 240, 640, 240);

      return ctx.getImageData(0, 0, 640, 480);
    },
  },
  {
    id: 'sample-cyber-portrait',
    name: 'Geometric Synth Portrait',
    description: 'High frequency diagonal vectors, text, rings and organic contrasts.',
    width: 640,
    height: 640,
    generate: () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 640;
      const ctx = canvas.getContext('2d')!;

      // Dark background
      ctx.fillStyle = '#101018';
      ctx.fillRect(0, 0, 640, 640);

      // Concentric rings
      ctx.lineWidth = 3;
      for (let r = 40; r <= 280; r += 35) {
        ctx.strokeStyle = `rgba(200, 210, 255, ${(1 - r / 320) * 0.8})`;
        ctx.beginPath();
        ctx.arc(320, 320, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Diagonal rays
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
        ctx.strokeStyle = 'rgba(160, 180, 240, 0.25)';
        ctx.beginPath();
        ctx.moveTo(320, 320);
        ctx.lineTo(320 + Math.cos(a) * 310, 320 + Math.sin(a) * 310);
        ctx.stroke();
      }

      // Central stylized polygon
      const polyGrad = ctx.createLinearGradient(150, 150, 490, 490);
      polyGrad.addColorStop(0, '#ff007f');
      polyGrad.addColorStop(0.5, '#00e5ff');
      polyGrad.addColorStop(1, '#ffffff');

      ctx.fillStyle = polyGrad;
      ctx.beginPath();
      ctx.moveTo(320, 140);
      ctx.lineTo(480, 260);
      ctx.lineTo(420, 460);
      ctx.lineTo(220, 460);
      ctx.lineTo(160, 260);
      ctx.closePath();
      ctx.fill();

      // Stylized face / eye contours
      ctx.fillStyle = '#0a0a10';
      ctx.beginPath();
      ctx.arc(280, 300, 20, 0, Math.PI * 2);
      ctx.arc(360, 300, 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(283, 297, 8, 0, Math.PI * 2);
      ctx.arc(363, 297, 8, 0, Math.PI * 2);
      ctx.fill();

      return ctx.getImageData(0, 0, 640, 640);
    },
  },
  {
    id: 'sample-checkerboard-diagonal',
    name: 'Fine Checkerboard & Diagonal Edge',
    description: 'Precision 1px and 4px checkerboards for edge aliasing evaluation.',
    width: 600,
    height: 600,
    generate: () => {
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 600;
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 600, 600);

      // 8px checkerboard quadrant
      const size = 16;
      for (let y = 0; y < 300; y += size) {
        for (let x = 0; x < 300; x += size) {
          if ((x / size + y / size) % 2 === 0) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x, y, size, size);
          }
        }
      }

      // Smooth diagonal gradient quadrant
      const diagGrad = ctx.createLinearGradient(300, 0, 600, 300);
      diagGrad.addColorStop(0, '#000000');
      diagGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = diagGrad;
      ctx.fillRect(300, 0, 300, 300);

      // Crisp diagonal knife-edge quadrant
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, 600);
      ctx.lineTo(300, 300);
      ctx.lineTo(300, 600);
      ctx.closePath();
      ctx.fill();

      // Sine wave / circular frequency patterns quadrant
      const imgData = ctx.getImageData(300, 300, 300, 300);
      for (let cy = 0; cy < 300; cy++) {
        for (let cx = 0; cx < 300; cx++) {
          const dist = Math.sqrt(cx * cx + cy * cy);
          const v = Math.round(128 + 127 * Math.sin(dist * 0.15));
          const idx = (cy * 300 + cx) * 4;
          imgData.data[idx] = v;
          imgData.data[idx + 1] = v;
          imgData.data[idx + 2] = v;
          imgData.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(imgData, 300, 300);

      return ctx.getImageData(0, 0, 600, 600);
    },
  },
];
