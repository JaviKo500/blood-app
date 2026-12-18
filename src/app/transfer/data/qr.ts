import qrcode from 'qrcode-generator';

/** The blank border a scanner needs around a code, in modules. */
const QUIET = 4;

export interface QrDrawing {
   /** SVG markup of the code, black on nothing: one path, drawn by ng-icon. */
   svg: string;
   /** Modules a side, without the border. */
   modules: number;
}

/**
 * A QR code of an ASCII text as SVG, at error correction M: the one a screen read by a camera
 * needs, and the size the page budget in transfer.codec.ts counts on.
 */
export function qrDrawing(text: string): QrDrawing {
   const code = qrcode(0, 'M');
   code.addData(text, 'Byte');
   code.make();
   const modules = code.getModuleCount();
   const side = modules + QUIET * 2;

   // A run of dark modules in a row is one rectangle, so the path has a few hundred commands
   // and not one per module.
   let path = '';
   for (let row = 0; row < modules; row++) {
      for (let col = 0; col < modules; col++) {
         if (!code.isDark(row, col)) continue;
         let end = col;
         while (end + 1 < modules && code.isDark(row, end + 1)) end++;
         path += `M${col + QUIET} ${row + QUIET}h${end - col + 1}v1h-${end - col + 1}z`;
         col = end;
      }
   }
   return {
      svg: `<svg viewBox="0 0 ${side} ${side}"><path fill="#000000" d="${path}"/></svg>`,
      modules,
   };
}
