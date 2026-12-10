require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Forest = require('../models/Forest');
const Wildlife = require('../models/Wildlife');
const Officer = require('../models/Officer');
const Incident = require('../models/Incident');
const Patrol = require('../models/Patrol');
const Inspection = require('../models/Inspection');
const FireIncident = require('../models/FireIncident');
const Notification = require('../models/Notification');
const Document = require('../models/Document');
const GisFeature = require('../models/GisFeature');

async function seedDatabase(closeConnection = false) {
  if (mongoose.connection.readyState === 0) {
    await connectDB();
  }

  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) {
    console.log('Database already contains data. Skipping seed.');
    if (closeConnection) await mongoose.connection.close();
    return;
  }

  console.log('Seeding EcoTrack AI initial dataset...');

  const users = await User.create([
    {
      name: 'Arjun Verma',
      email: 'admin@ecotrack.org',
      password: 'Password@123',
      role: 'admin',
      phone: '+91-9876543210',
      department: 'Central Forest Directorate',
      assignedZone: 'All Reserves'
    },
    {
      name: 'Meera Nair',
      email: 'officer@ecotrack.org',
      password: 'Password@123',
      role: 'officer',
      phone: '+91-9876543211',
      department: 'Western Ghats Division',
      assignedZone: 'Nilgiri Sector'
    },
    {
      name: 'Rohan Kulkarni',
      email: 'ranger@ecotrack.org',
      password: 'Password@123',
      role: 'ranger',
      phone: '+91-9876543212',
      department: 'Field Operations',
      assignedZone: 'North Beat'
    },
    {
      name: 'Priya Sharma',
      email: 'citizen@ecotrack.org',
      password: 'Password@123',
      role: 'citizen',
      phone: '+91-9876543213',
      department: 'Community Watch'
    }
  ]);

  const adminUser = users[0];
  const citizenUser = users[3];

  const forests = await Forest.create([
    {
      name: 'Nilgiri Biosphere Reserve',
      code: 'NBR-01',
      region: 'Western Ghats',
      forestType: 'Tropical',
      areaHectares: 55200,
      canopyCoverPercent: 86,
      status: 'Healthy',
      coordinates: { lat: 11.4916, lng: 76.7337 },
      description: 'Core montane and tropical moist forest zone with rich biodiversity.',
      createdBy: adminUser._id
    },
    {
      name: 'Sundarbans Mangrove Sanctuary',
      code: 'SMS-02',
      region: 'Eastern Delta',
      forestType: 'Mangrove',
      areaHectares: 42600,
      canopyCoverPercent: 78,
      status: 'Protected',
      coordinates: { lat: 21.9497, lng: 89.1833 },
      description: 'Tidal halophytic mangrove ecosystem protecting coastal buffers.',
      createdBy: adminUser._id
    },
    {
      name: 'Jim Corbett Pine & Sal Belt',
      code: 'JCB-03',
      region: 'Uttarakhand Foothills',
      forestType: 'Temperate',
      areaHectares: 31800,
      canopyCoverPercent: 71,
      status: 'Watch',
      coordinates: { lat: 29.53, lng: 78.7747 },
      description: 'Sub-Himalayan foothill forest monitored for seasonal dry-leaf fires.',
      createdBy: adminUser._id
    },
    {
      name: 'Satpura Deciduous Corridor',
      code: 'SDC-04',
      region: 'Central Highlands',
      forestType: 'Dry Deciduous',
      areaHectares: 28400,
      canopyCoverPercent: 64,
      status: 'Critical',
      coordinates: { lat: 22.495, lng: 78.434 },
      description: 'Key tiger dispersal corridor requiring anti-encroachment patrols.',
      createdBy: adminUser._id
    }
  ]);

  const officers = await Officer.create([
    {
      badgeId: 'ECO-OFF-101',
      fullName: 'Meera Nair',
      rank: 'Forest Range Officer',
      email: 'officer@ecotrack.org',
      phone: '+91-9876543211',
      assignedForest: forests[0]._id,
      shift: 'Morning',
      status: 'Active'
    },
    {
      badgeId: 'ECO-OFF-102',
      fullName: 'Rohan Kulkarni',
      rank: 'Deputy Ranger',
      email: 'ranger@ecotrack.org',
      phone: '+91-9876543212',
      assignedForest: forests[2]._id,
      shift: 'Afternoon',
      status: 'On Patrol'
    },
    {
      badgeId: 'ECO-OFF-103',
      fullName: 'Vikram Singh',
      rank: 'Wildlife Warden',
      email: 'vikram.warden@ecotrack.org',
      phone: '+91-9822114455',
      assignedForest: forests[1]._id,
      shift: 'Rotational',
      status: 'Active'
    },
    {
      badgeId: 'ECO-OFF-104',
      fullName: 'Ananya Das',
      rank: 'Beat Guard',
      email: 'ananya.guard@ecotrack.org',
      phone: '+91-9833001122',
      assignedForest: forests[3]._id,
      shift: 'Night',
      status: 'Active'
    }
  ]);

  await Wildlife.create([
    {
      commonName: 'Bengal Tiger',
      scientificName: 'Panthera tigris tigris',
      category: 'Mammal',
      forest: forests[0]._id,
      estimatedPopulation: 68,
      conservationStatus: 'Endangered',
      habitatStatus: 'Stable',
      notes: 'Steady prey density observed along riverine trails.'
    },
    {
      commonName: 'Asian Elephant',
      scientificName: 'Elephas maximus',
      category: 'Mammal',
      forest: forests[0]._id,
      estimatedPopulation: 215,
      conservationStatus: 'Endangered',
      habitatStatus: 'Recovering',
      notes: 'Seasonal herd movement tracked near southern waterholes.'
    },
    {
      commonName: 'Saltwater Crocodile',
      scientificName: 'Crocodylus porosus',
      category: 'Reptile',
      forest: forests[1]._id,
      estimatedPopulation: 140,
      conservationStatus: 'Least Concern',
      habitatStatus: 'Stable',
      notes: 'Healthy nesting sites along mangrove creeks.'
    },
    {
      commonName: 'Great Indian Hornbill',
      scientificName: 'Buceros bicornis',
      category: 'Bird',
      forest: forests[2]._id,
      estimatedPopulation: 92,
      conservationStatus: 'Vulnerable',
      habitatStatus: 'At Risk',
      notes: 'Requires protection of mature Ficus nesting trees.'
    },
    {
      commonName: 'Indian Pangolin',
      scientificName: 'Manis crassicaudata',
      category: 'Mammal',
      forest: forests[3]._id,
      estimatedPopulation: 34,
      conservationStatus: 'Critically Endangered',
      habitatStatus: 'Fragmented',
      notes: 'High poaching vigilance required in peripheral buffer zones.'
    }
  ]);

  await Incident.create([
    {
      trackingCode: 'ECO-2026-1001',
      title: 'Unauthorized Timber Cutting Near Sector B',
      category: 'Illegal Logging',
      severity: 'High',
      status: 'Investigating',
      source: 'Patrol',
      forest: forests[3]._id,
      locationText: 'Satpura North Ridge, Plot 14',
      description: 'Freshly felled teak logs and chainsaw marks discovered during dawn patrol.',
      reporterName: 'Rohan Kulkarni',
      assignedOfficer: officers[3]._id
    },
    {
      trackingCode: 'ECO-2026-1002',
      title: 'Damaged Perimeter Fencing by Highway',
      category: 'Fence Breach',
      severity: 'Medium',
      status: 'In Progress',
      source: 'Citizen',
      forest: forests[0]._id,
      locationText: 'Nilgiri East Boundary Mile 7',
      description: 'Solar perimeter wire cut along a 30m stretch near village approach road.',
      reporterName: 'Priya Sharma',
      reporterContact: 'citizen@ecotrack.org',
      reportedBy: citizenUser._id,
      assignedOfficer: officers[0]._id
    },
    {
      trackingCode: 'ECO-2026-1003',
      title: 'Suspected Snare Traps Found Near Waterhole',
      category: 'Poaching',
      severity: 'Critical',
      status: 'Reported',
      source: 'Officer',
      forest: forests[2]._id,
      locationText: 'Corbett Creek South Bank',
      description: 'Three wire snares dismantled; surveillance camera traps installed.',
      reporterName: 'Meera Nair',
      assignedOfficer: officers[1]._id
    },
    {
      trackingCode: 'ECO-2026-1004',
      title: 'Plastic Waste Dumping in Buffer Stream',
      category: 'Pollution',
      severity: 'Low',
      status: 'Resolved',
      source: 'Citizen',
      forest: forests[1]._id,
      locationText: 'Sundarbans Jetty Road',
      description: 'Tourist waste cleared by community volunteers and warning signs installed.',
      reporterName: 'Priya Sharma',
      reporterContact: 'citizen@ecotrack.org',
      reportedBy: citizenUser._id,
      assignedOfficer: officers[2]._id,
      resolutionNotes: 'Cleanup completed and waste bins placed.'
    }
  ]);

  await Patrol.create([
    {
      patrolCode: 'PAT-2026-01',
      forest: forests[0]._id,
      leadOfficer: officers[0]._id,
      sector: 'Nilgiri Core North-East Loop',
      scheduledDate: new Date(),
      teamSize: 5,
      distanceKm: 14.5,
      status: 'In Progress',
      findings: 'No encroachment; elephant herd sighted at Mile 4.'
    },
    {
      patrolCode: 'PAT-2026-02',
      forest: forests[3]._id,
      leadOfficer: officers[3]._id,
      sector: 'Satpura Buffer Perimeter',
      scheduledDate: new Date(Date.now() + 86400000),
      teamSize: 6,
      distanceKm: 18,
      status: 'Scheduled',
      findings: 'Pre-deployment briefing completed.'
    },
    {
      patrolCode: 'PAT-2026-03',
      forest: forests[1]._id,
      leadOfficer: officers[2]._id,
      sector: 'Mangrove Creek Boat Route 3',
      scheduledDate: new Date(Date.now() - 86400000),
      teamSize: 4,
      distanceKm: 22,
      status: 'Completed',
      findings: 'Tidal markers intact; zero illegal fishing boats.'
    }
  ]);

  await Inspection.create([
    {
      title: 'Q4 Ecological Canopy & Soil Audit',
      forest: forests[0]._id,
      inspector: officers[0]._id,
      inspectionType: 'Ecological Health',
      inspectionDate: new Date(),
      complianceScore: 91,
      status: 'Passed',
      findings: 'Canopy density remains above target baseline.',
      recommendations: 'Maintain invasive lantana clearing schedule.'
    },
    {
      title: 'Dry Season Firebreak Readiness Check',
      forest: forests[2]._id,
      inspector: officers[1]._id,
      inspectionType: 'Fire Readiness',
      inspectionDate: new Date(),
      complianceScore: 68,
      status: 'Action Required',
      findings: 'Two northern firebreaks need brush clearance before peak summer.',
      recommendations: 'Deploy 12-person clearing crew within 5 days.'
    }
  ]);

  await FireIncident.create([
    {
      alertCode: 'FIRE-2026-4410',
      forest: forests[2]._id,
      sectorLocation: 'Pine Ridge Compartment 9',
      severity: 'High',
      status: 'Active',
      affectedHectares: 12.5,
      cause: 'Human Negligence',
      assignedOfficer: officers[1]._id,
      resourcesDeployed: '2 Fire Tenders, 14 Forest Guards, Beat Water Tanker',
      notes: 'Wind shifting northeast; containment line being cut.'
    },
    {
      alertCode: 'FIRE-2026-4402',
      forest: forests[3]._id,
      sectorLocation: 'Satpura Southern Grasslands',
      severity: 'Moderate',
      status: 'Contained',
      affectedHectares: 4.2,
      cause: 'Agricultural Burn',
      assignedOfficer: officers[3]._id,
      resourcesDeployed: '1 Rapid Response Van, 8 Rangers',
      notes: 'Perimeter cooled; overnight mop-up underway.'
    }
  ]);

  await Notification.create([
    {
      title: 'Active Fire Alert: FIRE-2026-4410',
      message: 'High-severity brush fire active in Pine Ridge Compartment 9 (12.5 ha).',
      type: 'Fire',
      priority: 'Critical',
      targetRole: 'all',
      relatedLink: '/fire'
    },
    {
      title: 'Critical Poaching Alert: ECO-2026-1003',
      message: 'Snare traps discovered at Corbett Creek South Bank. Immediate patrol review.',
      type: 'Incident',
      priority: 'High',
      targetRole: 'officer',
      relatedLink: '/incidents'
    },
    {
      title: 'Inspection Action Required',
      message: 'Dry Season Firebreak Readiness Check scored 68% and requires brush clearance.',
      type: 'Inspection',
      priority: 'Normal',
      targetRole: 'all',
      relatedLink: '/inspections'
    }
  ]);

  await Document.create([
    {
      title: 'Standard Operating Procedure: Wildfire Containment',
      category: 'SOP',
      forest: forests[2]._id,
      version: '2.1',
      fileUrl: 'https://example.org/docs/wildfire-sop-v2.1.pdf',
      summary: 'Step-by-step dispatch and firebreak containment protocol for range officers.',
      tags: ['fire', 'sop', 'emergency'],
      status: 'Active',
      uploadedBy: adminUser._id
    },
    {
      title: 'Annual Biodiversity Census 2026',
      category: 'Survey Report',
      forest: forests[0]._id,
      version: '1.0',
      fileUrl: 'https://example.org/docs/biodiversity-census-2026.pdf',
      summary: 'Consolidated mammalian, avian, and canopy biodiversity survey.',
      tags: ['census', 'wildlife', '2026'],
      status: 'Active',
      uploadedBy: adminUser._id
    }
  ]);

  await GisFeature.create([
    {
      name: 'Nilgiri North Watchtower Alpha',
      featureType: 'Watchtower',
      geometryType: 'Point',
      forest: forests[0]._id,
      latitude: 11.512,
      longitude: 76.745,
      radiusMeters: 2000,
      status: 'Operational',
      description: 'Elevated solar-powered observation tower covering northern ridge.'
    },
    {
      name: 'Corbett Firebreak Zone 1',
      featureType: 'Firebreak',
      geometryType: 'LineString',
      forest: forests[2]._id,
      latitude: 29.541,
      longitude: 78.791,
      radiusMeters: 800,
      status: 'Alert',
      description: 'Cleared 15m firebreak strip bordering Pine Ridge Compartment 9.'
    },
    {
      name: 'Satpura Core Wildlife Corridor',
      featureType: 'Wildlife Corridor',
      geometryType: 'Polygon',
      forest: forests[3]._id,
      latitude: 22.502,
      longitude: 78.442,
      radiusMeters: 3500,
      status: 'Restricted',
      description: 'Protected nocturnal migration corridor; vehicle access prohibited.'
    },
    {
      name: 'Sundarbans Ranger Jetty Station',
      featureType: 'Ranger Station',
      geometryType: 'Point',
      forest: forests[1]._id,
      latitude: 21.958,
      longitude: 89.19,
      radiusMeters: 1200,
      status: 'Operational',
      description: 'Primary boat patrol launch dock and radio relay base.'
    }
  ]);

  console.log('Seed completed successfully.');
  if (closeConnection) await mongoose.connection.close();
}

if (require.main === module) {
  seedDatabase(true).catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}

module.exports = seedDatabase;
