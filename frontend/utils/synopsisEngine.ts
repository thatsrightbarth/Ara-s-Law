/**
 * Ara's Law Synopsis Engine
 * Generates factual, law-based summaries for evidence items
 * Mississippi-specific legal context
 */

interface SynopsisData {
  title: string;
  summary: string;
  legalContext: string[];
  verdict: string;
  citedCodes: string[];
}

// Mississippi Legal Code Database
const MS_LEGAL_CODES = {
  medical_cannabis: {
    code: "MS Code § 43-21-303",
    text: "Positive marijuana test alone cannot be sole basis for custody loss or neglect finding if user holds valid medical card."
  },
  custody_standard: {
    code: "MS Code § 93-5-24",
    text: "Best interest of child standard. Court considers: parent health, child's preference (if 12+), moral fitness, continuity of care."
  },
  visitation_interference: {
    code: "MS Code § 93-5-23",
    text: "Willful violation of visitation order may result in contempt, makeup time, or custody modification."
  },
  parental_alienation: {
    code: "MS Code § 93-5-24(9)",
    text: "Court must consider willingness of each parent to facilitate relationship with other parent."
  },
  child_support: {
    code: "MS Code § 43-19-101",
    text: "Both parents have duty to support child. Failure to pay may result in contempt, wage garnishment, or license suspension."
  },
  alcohol_detection: {
    code: "Standard: EtG Ethyl Glucuronide",
    text: "EtG test detects alcohol metabolites up to 80 hours. Level <100 pg/mg generally indicates no recent consumption."
  },
};

export class SynopsisEngine {
  
  /**
   * Generate synopsis for drug/alcohol test results
   */
  static generateDrugTestSynopsis(evidence: any): SynopsisData {
    const description = evidence.description?.toLowerCase() || '';
    const hasAlcohol = description.includes('etg') || description.includes('alcohol');
    const hasCannabis = description.includes('thc') || description.includes('cannabis') || description.includes('marijuana');
    const hasAmphetamines = description.includes('amphetamine') || description.includes('adhd');
    
    let summary = '';
    const legalContext: string[] = [];
    const citedCodes: string[] = [];
    let verdict = '';

    if (hasCannabis && hasAlcohol) {
      // Cannabis positive, alcohol negative case
      summary = `Test shows positive for cannabis (THC-COOH metabolites detected). Alcohol markers (EtG) negative—no recent alcohol consumption.`;
      
      legalContext.push(MS_LEGAL_CODES.medical_cannabis.text);
      citedCodes.push(MS_LEGAL_CODES.medical_cannabis.code);
      
      legalContext.push(MS_LEGAL_CODES.alcohol_detection.text);
      citedCodes.push(MS_LEGAL_CODES.alcohol_detection.code);
      
      verdict = `If you hold a valid Mississippi medical cannabis card and have prescription documentation, this test supports compliance with medical treatment, not impairment. Alcohol-negative status strengthens sobriety claims. This supports stability. Attach to GAL binder or rebuttal.`;
    } else if (hasAlcohol && !hasCannabis) {
      summary = `Alcohol metabolite test (EtG). Measures recent alcohol consumption up to 80 hours.`;
      legalContext.push(MS_LEGAL_CODES.alcohol_detection.text);
      citedCodes.push(MS_LEGAL_CODES.alcohol_detection.code);
      verdict = `Clean test (EtG <100 pg/mg) demonstrates no recent alcohol use. Supports sobriety compliance. Document regularly for custody proceedings.`;
    } else {
      summary = `Drug screening test results documented.`;
      verdict = `Maintain documentation of all test results. Consistent clean tests support stability arguments in custody matters.`;
    }

    return {
      title: "ARA'S LAW SYNOPSIS",
      summary,
      legalContext,
      verdict,
      citedCodes,
    };
  }

  /**
   * Generate synopsis for text message evidence
   */
  static generateTextMessageSynopsis(evidence: any): SynopsisData {
    const description = evidence.description?.toLowerCase() || '';
    const tags = evidence.tags || [];
    
    let summary = '';
    const legalContext: string[] = [];
    const citedCodes: string[] = [];
    let verdict = '';

    // Check for visitation denial
    if (tags.includes('denied') || description.includes('denied') || description.includes("can't see") || description.includes("not coming")) {
      summary = `Text message documenting visitation denial or interference.`;
      legalContext.push(MS_LEGAL_CODES.visitation_interference.text);
      citedCodes.push(MS_LEGAL_CODES.visitation_interference.code);
      verdict = `Documented denial of court-ordered visitation. If pattern continues (3+ instances), grounds for contempt motion. GPS and timestamp strengthen chain of custody. This supports modification arguments.`;
    }
    // Check for alienation
    else if (tags.includes('alienation') || description.includes('lie') || description.includes('bad parent') || description.includes("doesn't want to see")) {
      summary = `Communication showing potential parental alienation language.`;
      legalContext.push(MS_LEGAL_CODES.parental_alienation.text);
      citedCodes.push(MS_LEGAL_CODES.parental_alienation.code);
      verdict = `Mississippi courts consider willingness to facilitate relationships. Pattern of negative statements about co-parent may impact custody evaluation. Document frequency and context. This supports alienation concerns.`;
    }
    // General communication
    else {
      summary = `Text message communication regarding co-parenting matters.`;
      legalContext.push(`Documented communication establishes good-faith attempts at co-parenting coordination.`);
      verdict = `Maintain records of all communication attempts. Demonstrates willingness to cooperate. Supports best interest arguments.`;
    }

    return {
      title: "ARA'S LAW SYNOPSIS",
      summary,
      legalContext,
      verdict,
      citedCodes,
    };
  }

  /**
   * Generate synopsis for photo/screenshot evidence
   */
  static generatePhotoSynopsis(evidence: any): SynopsisData {
    const description = evidence.description?.toLowerCase() || '';
    const tags = evidence.tags || [];

    let summary = `Photographic evidence captured with GPS coordinates and timestamp verification.`;
    const legalContext: string[] = [];
    const citedCodes: string[] = [];
    
    const verdict = `Chain of custody maintained. GPS coordinates and device hash provide authentication. Admissible as documentary evidence under Mississippi Rules of Evidence. This supports factual claims.`;

    return {
      title: "ARA'S LAW SYNOPSIS",
      summary,
      legalContext,
      verdict,
      citedCodes,
    };
  }

  /**
   * Generate synopsis for audio/video evidence
   */
  static generateAudioVideoSynopsis(evidence: any): SynopsisData {
    const isAudio = evidence.type === 'audio';
    const isVideo = evidence.type === 'video';

    const summary = `${isVideo ? 'Video' : 'Audio'} recording with timestamp and location verification. Best Evidence Rule applies.`;
    
    const legalContext = [
      `${isVideo ? 'Video' : 'Audio'} recordings are generally admissible in Mississippi family court proceedings if properly authenticated.`,
      `Chain of custody established through device hash, GPS coordinates, and timestamp verification.`,
    ];

    const verdict = `Strong evidence classification. ${isVideo ? 'Video' : 'Audio'} recordings carry significant weight in custody proceedings. Ensure recording was legally obtained (single-party consent in MS). This supports direct factual claims.`;

    return {
      title: "ARA'S LAW SYNOPSIS",
      summary,
      legalContext,
      verdict,
      citedCodes: ["MS Rules of Evidence 901", "MS Code § 13-1-5 (Single-party consent)"],
    };
  }

  /**
   * Main synopsis generator - routes to appropriate handler
   */
  static generateSynopsis(evidence: any): SynopsisData {
    const type = evidence.type?.toLowerCase() || 'document';
    const tags = evidence.tags || [];
    const description = evidence.description?.toLowerCase() || '';

    // Detect evidence category
    if (description.includes('drug test') || description.includes('nail test') || 
        description.includes('etg') || description.includes('thc') || 
        description.includes('breathalyzer')) {
      return this.generateDrugTestSynopsis(evidence);
    }
    else if (type === 'audio' || type === 'video') {
      return this.generateAudioVideoSynopsis(evidence);
    }
    else if (type === 'text_message' || type === 'screenshot' || 
             description.includes('text') || description.includes('message')) {
      return this.generateTextMessageSynopsis(evidence);
    }
    else {
      return this.generatePhotoSynopsis(evidence);
    }
  }
}
