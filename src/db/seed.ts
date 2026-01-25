import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Starting database seed...');

    // Create admin user
    const bcrypt = await import('bcryptjs');
    const hashedPassword = await bcrypt.default.hash('admin123', 10);

    const admin = await prisma.user.upsert({
        where: { userId: 'admin' },
        update: {
            password: hashedPassword
        },
        create: {
            userId: 'admin',
            name: 'Administrator',
            password: hashedPassword,
            role: 'admin'
        }
    });

    console.log('✅ Admin user created:', admin.userId);

    // Create sample student users
    const students = [
    ];

    for (const student of students) {
        const hashedStudentPassword = await bcrypt.default.hash(student.password, 10);
        await prisma.user.upsert({
            where: { userId: student.userId },
            update: {},
            create: {
                userId: student.userId,
                name: student.name,
                password: hashedStudentPassword,
                role: 'student'
            }
        });
        console.log('✅ Student user created:', student.userId);
    }

    // Create sample challenges
    const challenges = [
        {
            title: "Scanf String Overflow Risk",
            category: "I/O Operations",
            description:
                "The scanf function reads a string without a width limit specified in the format string. If the input exceeds the buffer size, it causes a buffer overflow (runtime crash/security flaw).",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    char accessCode[4];

    printf("--- Security System ---\\n");
    printf("Initializing...\\n");
    printf("Enter 4-digit Access Code: ");

    scanf("%s", accessCode);

    printf("Verifying code...\\n");
    printf("Code received: %s\\n", accessCode);
    
    printf("Access Granted.\\n");
    printf("Welcome to the vault.\\n");

    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    char accessCode[4];

    printf("--- Security System ---\\n");
    printf("Initializing...\\n");
    printf("Enter 4-digit Access Code: ");

    scanf("%3s", accessCode);

    printf("Verifying code...\\n");
    printf("Code received: %s\\n", accessCode);
    
    printf("Access Granted.\\n");
    printf("Welcome to the vault.\\n");

    return 0;
}`,
            difficulty: "medium",
            points: 40,
            timeLimit: 60,
        },
        {
            title: "Printf Missing Format Specifier",
            category: "I/O Operations",
            description:
                "The printf function is passed a variable as the second argument, but the format string is missing the corresponding format specifier (e.g., %d).",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    int currentSpeed = 55;
    int limit = 60;

    printf("Speed Monitor\\n");
    printf("-------------\\n");
    
    printf("Current Speed: ");
    printf(currentSpeed); 
    
    printf("\\nLimit: %d\\n", limit);
    printf("Drive Safely.\\n");

    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int currentSpeed = 55;
    int limit = 60;

    printf("Speed Monitor\\n");
    printf("-------------\\n");
    
    printf("Current Speed: %d", currentSpeed);
    
    printf("\\nLimit: %d\\n", limit);
    printf("Drive Safely.\\n");

    return 0;
}`,
            difficulty: "easy",
            points: 20,
            timeLimit: 60,
        },
        {
            title: "Invalid Octal Constant",
            category: "Data Types",
            description:
                "In C, a number starting with 0 is treated as octal. Octal digits are 0-7. Using digits 8 or 9 causes a compilation error.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    int serialNumber = 0123;
    int batchCode = 089; 

    printf("Inventory Check\\n");
    printf("Scanning items...\\n");

    printf("Serial: %d\\n", serialNumber);
    printf("Batch: %d\\n", batchCode);

    printf("Item verified.\\n");
    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int serialNumber = 123;
    int batchCode = 89;

    printf("Inventory Check\\n");
    printf("Scanning items...\\n");

    printf("Serial: %d\\n", serialNumber);
    printf("Batch: %d\\n", batchCode);

    printf("Item verified.\\n");
    return 0;
}`,
            difficulty: "easy",
            points: 30,
            timeLimit: 45,
        },
        {
            title: "Signed Char Overflow",
            category: "Data Types",
            description:
                "A standard signed char typically holds values from -128 to 127. Assigning 200 causes an overflow, resulting in a negative value when printed.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    char dataByte;
    int inputValue = 200;

    printf("Data Transmission\\n");
    printf("Sending byte: %d\\n", inputValue);

    dataByte = inputValue;

    printf("Byte received: %d\\n", dataByte);
    
    if (dataByte == 200) {
        printf("Transmission Successful.\\n");
    } else {
        printf("Data Corruption Detected.\\n");
    }

    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    unsigned char dataByte;
    int inputValue = 200;

    printf("Data Transmission\\n");
    printf("Sending byte: %d\\n", inputValue);

    dataByte = inputValue;

    printf("Byte received: %d\\n", dataByte);
    
    if (dataByte == 200) {
        printf("Transmission Successful.\\n");
    } else {
        printf("Data Corruption Detected.\\n");
    }

    return 0;
}`,
            difficulty: "medium",
            points: 40,
            timeLimit: 60,
        },
        {
            title: "Preprocessor Define Syntax",
            category: "Variables",
            description:
                "Preprocessor directives like #define should not end with a semicolon. If they do, the semicolon becomes part of the replacement text, causing syntax errors in code.",
            language: "c",
            codeSnippet: `#include <stdio.h>

#define MAX_ATTEMPTS 3;

int main() {
    int currentAttempt = 1;

    printf("Login System\\n");
    printf("Attempt %d of %d\\n", currentAttempt, MAX_ATTEMPTS);

    if (currentAttempt < MAX_ATTEMPTS) {
        printf("Please try again.\\n");
    }

    return 0;
}`,
            correctCode: `#include <stdio.h>

#define MAX_ATTEMPTS 3

int main() {
    int currentAttempt = 1;

    printf("Login System\\n");
    printf("Attempt %d of %d\\n", currentAttempt, MAX_ATTEMPTS);

    if (currentAttempt < MAX_ATTEMPTS) {
        printf("Please try again.\\n");
    }

    return 0;
}`,
            difficulty: "easy",
            points: 30,
            timeLimit: 45,
        },
        {
            title: "Variable Shadowing Logic",
            category: "Variables",
            description:
                "A variable declared in an inner scope (inside the if block) shadows the outer variable. Modifications to the inner variable do not affect the outer one.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    int score = 0;

    printf("Game Start\\n");
    printf("Initial Score: %d\\n", score);

    if (1) {
        int score = 100;
        printf("Bonus collected! Score: %d\\n", score);
    }

    printf("Game Over.\\n");
    printf("Final Score: %d\\n", score); 

    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int score = 0;

    printf("Game Start\\n");
    printf("Initial Score: %d\\n", score);

    if (1) {
        score = 100;
        printf("Bonus collected! Score: %d\\n", score);
    }

    printf("Game Over.\\n");
    printf("Final Score: %d\\n", score); 

    return 0;
}`,
            difficulty: "medium",
            points: 40,
            timeLimit: 60,
        },
        {
            title: "Bitwise NOT in Conditional",
            category: "Operators",
            description:
                "Using the bitwise NOT (~) operator reverses bits, not boolean truth. ~1 is not 0 (false), it is usually -2 (true in C conditionals). This breaks the logic.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    int isConnected = 1;

    printf("Network Status Check\\n");
    printf("Pinging server...\\n");

    if (~isConnected) {
        printf("Error: Not Connected.\\n");
        printf("Please check cables.\\n");
    } else {
        printf("Success: Connected.\\n");
    }

    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int isConnected = 1;

    printf("Network Status Check\\n");
    printf("Pinging server...\\n");

    if (!isConnected) {
        printf("Error: Not Connected.\\n");
        printf("Please check cables.\\n");
    } else {
        printf("Success: Connected.\\n");
    }

    return 0;
}`,
            difficulty: "medium",
            points: 50,
            timeLimit: 60,
        },
        {
            title: "Ternary Operator Syntax",
            category: "Operators",
            description:
                "The ternary operator requires a colon (:) to separate the true and false expressions. Missing it is a syntax error.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    int age = 20;
    int status;

    printf("Voter Registration\\n");
    printf("Verifying age...\\n");

    status = (age >= 18) ? 1 ; 0;

    printf("Status Code: %d\\n", status);
    
    if (status == 1) printf("Allowed.\\n");

    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int age = 20;
    int status;

    printf("Voter Registration\\n");
    printf("Verifying age...\\n");

    status = (age >= 18) ? 1 : 0;

    printf("Status Code: %d\\n", status);
    
    if (status == 1) printf("Allowed.\\n");

    return 0;
}`,
            difficulty: "easy",
            points: 30,
            timeLimit: 45,
        },
        {
            title: "Switch Case Syntax Error",
            category: "Conditional Statements",
            description:
                "Case labels must be followed by a colon (:). Using a semicolon (;) causes a syntax error.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    int choice = 1;

    printf("System Menu\\n");
    printf("1. Run\\n2. Stop\\n");

    switch (choice) {
        case 1;
            printf("Running system...\\n");
            break;
        case 2;
            printf("Stopping system...\\n");
            break;
    }

    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int choice = 1;

    printf("System Menu\\n");
    printf("1. Run\\n2. Stop\\n");

    switch (choice) {
        case 1:
            printf("Running system...\\n");
            break;
        case 2:
            printf("Stopping system...\\n");
            break;
    }

    return 0;
}`,
            difficulty: "easy",
            points: 30,
            timeLimit: 45,
        },
        {
            title: "Indentation Logic Trap",
            category: "Conditional Statements",
            description:
                "C does not use indentation for block scope. Without braces, only the first line is conditional. The second line executes unconditionally.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    int debugMode = 0;

    printf("Application Start\\n");
    
    if (debugMode) 
        printf("Debug Info: Variable x = 10\\n");
        printf("Debug Info: Memory OK\\n");
    
    printf("Processing Data...\\n");
    printf("Complete.\\n");

    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int debugMode = 0;

    printf("Application Start\\n");
    
    if (debugMode) {
        printf("Debug Info: Variable x = 10\\n");
        printf("Debug Info: Memory OK\\n");
    }
    
    printf("Processing Data...\\n");
    printf("Complete.\\n");

    return 0;
}`,
            difficulty: "medium",
            points: 40,
            timeLimit: 60,
        },
        {
            title: "While Loop Semicolon Error",
            category: "Looping Statements",
            description:
                "Placing a semicolon immediately after the while condition creates an empty loop body that runs forever if the condition is true.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    int i = 0;

    printf("Loading Bar\\n");
    printf("Please wait...\\n");

    while (i < 5); 
    {
        printf("*");
        i++;
    }

    printf("\\nLoaded.\\n");
    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int i = 0;

    printf("Loading Bar\\n");
    printf("Please wait...\\n");

    while (i < 5)
    {
        printf("*");
        i++;
    }

    printf("\\nLoaded.\\n");
    return 0;
}`,
            difficulty: "easy",
            points: 30,
            timeLimit: 45,
        },
        {
            title: "Incorrect Loop Variable Update",
            category: "Looping Statements",
            description:
                "The loop iterates using 'i', but the update statement increments 'j', causing 'i' to never change and the loop to run infinitely.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    int i;
    int j = 0;

    printf("Matrix Row Initialization\\n");
    printf("Setting defaults...\\n");

    for (i = 0; i < 10; j++) {
        printf("Initializing Row %d\\n", i);
        // Initialization logic here
    }

    printf("Done.\\n");
    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int i;
    int j = 0;

    printf("Matrix Row Initialization\\n");
    printf("Setting defaults...\\n");

    for (i = 0; i < 10; i++) {
        printf("Initializing Row %d\\n", i);
    }

    printf("Done.\\n");
    return 0;
}`,
            difficulty: "medium",
            points: 50,
            timeLimit: 60,
        },
        {
            title: "C99 Loop Scope Error",
            category: "Looping Statements",
            description:
                "Declaring a loop variable inside the for header (C99 standard) restricts its scope to the loop. Accessing it after the loop causes a compile error.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    printf("Search Algorithm\\n");
    printf("Scanning index...\\n");

    for (int i = 0; i < 10; i++) {
        if (i == 5) {
            printf("Found target at 5.\\n");
            break;
        }
    }

    printf("Last checked index: %d\\n", i);
    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int i; 
    printf("Search Algorithm\\n");
    printf("Scanning index...\\n");

    for (i = 0; i < 10; i++) {
        if (i == 5) {
            printf("Found target at 5.\\n");
            break;
        }
    }

    printf("Last checked index: %d\\n", i);
    return 0;
}`,
            difficulty: "medium",
            points: 40,
            timeLimit: 60,
        },
        {
            title: "Continue Without Increment",
            category: "Jump Statements",
            description:
                "In a while loop, if 'continue' is executed before the loop variable is updated, the loop restarts with the same value, causing an infinite loop.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    int i = 0;

    printf("Filtering Even Numbers\\n");

    while (i < 10) {
        if (i % 2 == 0) {
            printf("Skipping even...\\n");
            continue;
        }
        
        printf("Processing odd: %d\\n", i);
        i++;
    }

    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int i = 0;

    printf("Filtering Even Numbers\\n");

    while (i < 10) {
        if (i % 2 == 0) {
            printf("Skipping even...\\n");
            i++;
            continue;
        }
        
        printf("Processing odd: %d\\n", i);
        i++;
    }

    return 0;
}`,
            difficulty: "medium",
            points: 60,
            timeLimit: 150,
        },
        {
            title: "Goto Into Loop Logic",
            category: "Jump Statements",
            description:
                "Jumping into the middle of a loop using goto skips the loop initialization and logic, leading to undefined behavior or infinite loops.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    printf("Program Start\\n");
    
    goto jumpPoint;

    for (int i = 0; i < 5; i++) {
        printf("Loop Start.\\n");
        
        jumpPoint:
        printf("Processing item %d\\n", i);
    }

    printf("Program End\\n");
    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    printf("Program Start\\n");
    
    for (int i = 0; i < 5; i++) {
        printf("Loop Start.\\n");
        printf("Processing item %d\\n", i);
    }

    printf("Program End\\n");
    return 0;
}`,
            difficulty: "medium",
            points: 40,
            timeLimit: 60,
        },
        {
            title: "Negative Array Size",
            category: "1D Arrays",
            description: "Declaring an array with a negative size is a syntax error.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    int size = -10;
    
    printf("Memory Allocator\\n");
    printf("Requested size: %d\\n", size);

    int buffer[size];

    printf("Buffer allocated successfully.\\n");
    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int size = 10;
    
    printf("Memory Allocator\\n");
    printf("Requested size: %d\\n", size);

    int buffer[size];

    printf("Buffer allocated successfully.\\n");
    return 0;
}`,
            difficulty: "easy",
            points: 30,
            timeLimit: 45,
        },
        {
            title: "Void Array Declaration",
            category: "1D Arrays",
            description:
                "You cannot create an array of type void because void has no size. This is a syntax error.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    printf("Generic Data Holder\\n");
    printf("Initializing storage...\\n");

    void dataStore[100];

    printf("Storage ready.\\n");
    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    printf("Generic Data Holder\\n");
    printf("Initializing storage...\\n");

    unsigned char dataStore[100];

    printf("Storage ready.\\n");
    return 0;
}`,
            difficulty: "easy",
            points: 30,
            timeLimit: 45,
        },
        {
            title: "2D Array Comma Declaration",
            category: "2D Arrays",
            description:
                "Using a comma to separate dimensions in a declaration (e.g., [2,2]) is invalid C syntax. Each dimension must have its own brackets.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    printf("Grid System\\n");
    printf("Creating 5x5 map...\\n");

    int map[5, 5];

    map[0][0] = 1;

    printf("Map created.\\n");
    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    printf("Grid System\\n");
    printf("Creating 5x5 map...\\n");

    int map[5][5];

    map[0][0] = 1;

    printf("Map created.\\n");
    return 0;
}`,
            difficulty: "easy",
            points: 30,
            timeLimit: 45,
        },
        {
            title: "2D Array Loop Bounds",
            category: "2D Arrays",
            description:
                "The loop iterates correctly for the rows but goes out of bounds for the columns (using <= 2 on size 2).",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    int matrix[2][2];
    int r, c;

    printf("Matrix Reset Tool\\n");

    for (r = 0; r < 2; r++) {
        for (c = 0; c <= 2; c++) {
            matrix[r][c] = 0;
            printf("Cleared %d,%d\\n", r, c);
        }
    }

    printf("Reset Complete.\\n");
    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int matrix[2][2];
    int r, c;

    printf("Matrix Reset Tool\\n");

    for (r = 0; r < 2; r++) {
        for (c = 0; c < 2; c++) {
            matrix[r][c] = 0;
            printf("Cleared %d,%d\\n", r, c);
        }
    }

    printf("Reset Complete.\\n");
    return 0;
}`,
            difficulty: "medium",
            points: 50,
            timeLimit: 60,
        },
        {
            title: "Scanf Delimiter Mismatch",
            category: "I/O Operations",
            description:
                "The scanf format string expects a comma between inputs, but the user is prompted to enter them with spaces, causing the second variable to fail reading.",
            language: "c",
            codeSnippet: `#include <stdio.h>

int main() {
    int x, y;

    printf("Coordinate Input System\\n");
    printf("Please enter x and y separated by a space (e.g., 10 20): ");

    scanf("%d,%d", &x, &y);

    printf("Coordinates received.\\n");
    printf("X: %d, Y: %d\\n", x, y);

    return 0;
}`,
            correctCode: `#include <stdio.h>

int main() {
    int x, y;

    printf("Coordinate Input System\\n");
    printf("Please enter x and y separated by a space (e.g., 10 20): ");

    scanf("%d %d", &x, &y);

    printf("Coordinates received.\\n");
    printf("X: %d, Y: %d\\n", x, y);

    return 0;
}`,
            difficulty: "medium",
            points: 40,
            timeLimit: 60,
        },
    ];


    for (const challenge of challenges) {
        await prisma.challenge.create({
            data: {
                ...challenge,
                createdById: admin.id
            }
        });
        console.log('✅ Challenge created:', challenge.title);
    }

    console.log('\n🎉 Database seeding completed successfully!');
}

main()
    .catch((e) => {
        console.error('❌ Error seeding database:', e);
        // @ts-ignore - process not defined in TS
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
