export const LEVELS = [
  {
    id: 1,
    name: "Beach Bottles & Pots",
    description: "Hold & drag to fire a stream of balls and knock all items off the wooden stand!",
    balls: 25,
    targetPercentage: 80,
    build: (physics) => {
      // 9 columns wide (-4 to 4), 6 rows high
      const cols = 9;
      const rows = 6;
      const startX = -(cols - 1) / 2; // -4.0

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const gridX = startX + c;
          const gridY = r;

          let type = 'bottle';
          if (r === 0 || r === 2 || r === 4) {
            // Alternating stone blocks and orange jars
            const isStone = (c + (r === 2 ? 1 : 0)) % 2 === 0;
            type = isStone ? 'stone' : 'jar';
          } else {
            // Rows 1, 3, 5 are Water bottles
            type = 'bottle';
          }

          physics.addTarget({
            type: type,
            gridX: gridX,
            gridY: gridY,
            width: 0.96,
            height: 1.0,
            depth: 0.96,
            mass: type === 'bottle' ? 1.5 : (type === 'jar' ? 2.0 : 2.8)
          });
        }
      }
    }
  },
  {
    id: 2,
    name: "TNT Chain Reaction",
    description: "Hit the glowing TNT barrels to clear entire rows instantly!",
    balls: 20,
    targetPercentage: 85,
    build: (physics) => {
      const cols = 9;
      const rows = 6;
      const startX = -(cols - 1) / 2;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const gridX = startX + c;
          const gridY = r;

          let type = 'bottle';
          // Strategic TNT locations
          if ((r === 1 && (c === 2 || c === 6)) || (r === 3 && c === 4)) {
            type = 'tnt';
          } else if (r % 2 === 0) {
            type = (c % 2 === 0) ? 'jar' : 'stone';
          }

          physics.addTarget({
            type: type,
            gridX: gridX,
            gridY: gridY,
            width: 0.96,
            height: 1.0,
            depth: 0.96,
            mass: type === 'tnt' ? 1.2 : 2.0
          });
        }
      }
    }
  },
  {
    id: 3,
    name: "Tropical Pyramid",
    description: "A fortress of pots and bottles! Aim for the base!",
    balls: 25,
    targetPercentage: 85,
    build: (physics) => {
      // Stepped pyramid formation
      const rowLengths = [9, 7, 5, 3, 1];
      for (let r = 0; r < rowLengths.length; r++) {
        const count = rowLengths[r];
        const startX = -(count - 1) / 2;

        for (let c = 0; c < count; c++) {
          const gridX = startX + c;
          const gridY = r;

          let type = (r % 2 === 0) ? 'jar' : 'bottle';
          if (r === 0 && (c === 2 || c === 6)) type = 'stone';
          if (r === 2 && c === 1) type = 'tnt';

          physics.addTarget({
            type: type,
            gridX: gridX,
            gridY: gridY,
            width: 0.96,
            height: 1.0,
            depth: 0.96,
            mass: 2.0
          });
        }
      }
    }
  },
  {
    id: 4,
    name: "The Mega Beach Fortress",
    description: "High density stack! Unleash maximum firepower!",
    balls: 30,
    targetPercentage: 88,
    build: (physics) => {
      const cols = 9;
      const rows = 7;
      const startX = -(cols - 1) / 2;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const gridX = startX + c;
          const gridY = r;

          let type = 'bottle';
          if (r === 0 || r === 3) {
            type = (c % 2 === 0) ? 'stone' : 'jar';
          } else if (r === 2 && (c === 1 || c === 7)) {
            type = 'tnt';
          } else if (r === 5 && c === 4) {
            type = 'tnt';
          } else if (r % 2 === 1) {
            type = 'bottle';
          }

          physics.addTarget({
            type: type,
            gridX: gridX,
            gridY: gridY,
            width: 0.96,
            height: 1.0,
            depth: 0.96,
            mass: 2.2
          });
        }
      }
    }
  }
];
