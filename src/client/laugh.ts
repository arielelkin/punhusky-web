export function castLaugh(speaker: 'husky' | 'mona' | 'teddy') {
  const count = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1))
  switch (speaker) {
    case 'husky':
      if (Math.random() < 0.8) return 'ha ha ha ha ha ha'
      return Math.random() < 0.5 ? 'ha ha ha ha' : 'ha ha ha ha ha ha ha ha'
    case 'mona':
      return Array(count(5, 11)).fill('ha').join(', ')
    case 'teddy':
      return 'hahaha'.repeat(count(3, 5))
  }
}
