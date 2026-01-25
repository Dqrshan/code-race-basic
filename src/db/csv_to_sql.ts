import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import csv from 'csv-parser';

const prisma = new PrismaClient();

// --- Configuration ---
const CSV_FILENAME: string = 'data.csv';
const OUTPUT_DIR: string = 'csv_output';
const PASSWORD_CSV_FILENAME: string = 'password_list.csv';
const BATCH_COLUMN_NAME: string = 'Batch';
const HASH_SALT_ROUNDS: number = 10;
const DUMMY_PASSWORD_LENGTH: number = 6;

// Your CSV headers
const CSV_HEADERS: string[] = [
    'roll no', 'Name', 'Admission No.', 'Branch', 'Section', 'Year',
    'Faculty', 'Subject', 'Subject Code', 'EMail', BATCH_COLUMN_NAME
];

// Headers for the password CSV file
const PASSWORD_CSV_HEADERS: string[] = [
    'Roll No./User ID', 'Name', 'Admission No.', 'Branch', 'Section', 'EMail', 'Password'
];

interface StudentRow {
    [key: string]: string;
}

/**
 * Generates a random 6-digit password.
 */
function generateDummyPassword(): string {
    const randomNum = Math.floor(100000 + Math.random() * 900000);
    return String(randomNum);
}

/**
 * Escapes values for CSV output.
 */
function escapeCsvValue(value: string): string {
    return value.replace(/"/g, '""').trim();
}

/**
 * Reads a CSV, hashes passwords, creates users in database via Prisma, and exports password list.
 */
async function importStudentsFromCsv() {
    console.log('🌱 Starting CSV import from:', CSV_FILENAME);

    // 1. Create the output directory for password CSV
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    console.log(`Directory '${OUTPUT_DIR}' ensured.`);

    const passwordList: string[] = [PASSWORD_CSV_HEADERS.join(',')];
    let successCount = 0;
    let skipCount = 0;

    try {
        const results: StudentRow[] = [];

        // 2. Stream the CSV data
        const stream = fs.createReadStream(CSV_FILENAME)
            .pipe(csv({ headers: CSV_HEADERS, skipLines: 1 }));

        for await (const row of stream) {
            results.push(row as StudentRow);
        }

        console.log(`\n📖 Read ${results.length} records from CSV.`);

        if (results.length === 0) {
            console.error('❌ Error: No valid data found in CSV.');
            return;
        }

        // 3. Process each row and insert into database
        for (const row of results) {
            const rollNo = row['roll no'];
            const name = row['Name'];
            const admissionNo = row['Admission No.'];
            const branch = row['Branch'];
            const section = row['Section'];
            const year = row['Year'];
            const faculty = row['Faculty'];
            const subject = row['Subject'];
            const subjectCode = row['Subject Code'];
            const email = row['EMail'];
            const batch = row[BATCH_COLUMN_NAME];

            if (!rollNo || !name) {
                console.warn(`⚠️  Skipping row with missing roll no or name: ${JSON.stringify(row)}`);
                skipCount++;
                continue;
            }

            // Skip batches that are not relevant
            if (batch !== 'B3') continue;

            // Generate the dummy password
            const dummyPassword = generateDummyPassword();

            // Hash the password
            const bcrypt = await import('bcryptjs');

            const hashedPassword = await bcrypt.default.hash(dummyPassword, HASH_SALT_ROUNDS);

            try {
                // Create user in database using Prisma
                await prisma.user.upsert({
                    where: { userId: rollNo.toLowerCase().trim() },
                    update: {
                        name: name.trim(),
                        password: hashedPassword,
                        admissionNo: admissionNo?.trim() || null,
                        branch: branch?.trim() || null,
                        section: section?.trim() || null,
                        year: year ? parseInt(year) : null,
                        faculty: faculty?.trim() || null,
                        subject: subject?.trim() || null,
                        subjectCode: subjectCode?.trim() || null,
                        email: email?.trim() || null,
                        batch: batch?.trim() || null,
                    },
                    create: {
                        userId: rollNo.toLowerCase().trim(),
                        name: name.trim(),
                        password: hashedPassword,
                        role: 'student',
                        admissionNo: admissionNo?.trim() || null,
                        branch: branch?.trim() || null,
                        section: section?.trim() || null,
                        year: year ? parseInt(year) : null,
                        faculty: faculty?.trim() || null,
                        subject: subject?.trim() || null,
                        subjectCode: subjectCode?.trim() || null,
                        email: email?.trim() || null,
                        batch: batch?.trim() || null,
                    }
                });

                // Add to password list CSV
                const passwordCsvRecord = [
                    rollNo,
                    name,
                    admissionNo || '',
                    branch || '',
                    section || '',
                    email || '',
                    dummyPassword
                ].map(val => `"${escapeCsvValue(val)}"`).join(',');

                passwordList.push(passwordCsvRecord);
                successCount++;
                console.log(`✅ Student imported: ${name} (${rollNo})`);

            } catch (error) {
                console.error(`❌ Error importing student ${rollNo}:`, error);
                skipCount++;
            }
        }

        // 4. Write the password list CSV
        const passwordCsvPath = path.join(OUTPUT_DIR, PASSWORD_CSV_FILENAME);
        fs.writeFileSync(passwordCsvPath, passwordList.join('\n'), 'utf-8');
        console.log(`\n✅ Password list saved to: ${passwordCsvPath}`);

        console.log(`\n🎉 Import completed!`);
        console.log(`   ✅ Successfully imported: ${successCount}`);
        console.log(`   ⚠️  Skipped: ${skipCount}`);

    } catch (error) {
        console.error('❌ An error occurred during CSV processing:', error);
    }
}

// Run the function
importStudentsFromCsv()
    .catch((e) => {
        console.error('❌ Error importing students:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });